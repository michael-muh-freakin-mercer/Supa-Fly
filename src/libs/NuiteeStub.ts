import { vi } from 'vitest';
import { createNuiteeClient } from './NuiteeConnect';

export type StubbedRequest = { endpoint: string; body: unknown };

/**
 * Stands in for Nuitee Connect at the network, for unit tests: answers each `METHOD /path` it is given with that
 * body, answers anything else with a 404, and records every request. Undo it with `vi.unstubAllGlobals()`.
 * @param answers - The body to answer with, by `METHOD /path`, the path without the host and version.
 * @returns A sandbox client, and the requests it sent in order.
 */
export const stubNuitee = (answers: Record<string, unknown>) => {
  const requests: StubbedRequest[] = [];

  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace(/^\/v3\.0/u, '');
    const endpoint = `${init.method ?? 'GET'} ${path}`;
    requests.push({
      endpoint,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const answer = answers[endpoint];

    return await Promise.resolve(
      answer === undefined
        ? Response.json(
            { error: { code: 404, message: `${endpoint} isn't stubbed` } },
            { status: 404 },
          )
        : Response.json(answer),
    );
  });

  return { nuitee: createNuiteeClient({ state: 'sandbox', apiKey: 'sand_test' }), requests };
};
