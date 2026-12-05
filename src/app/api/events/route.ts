import { NextRequest } from 'next/server';
import { stateEmitter } from '@/lib/local-store';

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send('connected', { ok: true, ts: Date.now() });

      const onUpdate = (payload: unknown) => {
        send('update', payload);
      };

      stateEmitter.on('update', onUpdate);

      const heartbeat = setInterval(() => {
        send('ping', { ts: Date.now() });
      }, 15000);

      req.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
        stateEmitter.off('update', onUpdate);
        try {
          controller.close();
        } catch {
          // Ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
