// scan-lambda/utils/http-client.ts
// Custom HTTP client using Node.js built-in https — no axios, no fetch polyfill

import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';

export interface HttpResponse {
  status: number;
  headers: Record<string, string | string[]>;
  body: string;
  timeMs: number;
}

export interface HttpOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  followRedirects?: boolean;
  maxRedirects?: number;
}

export async function httpRequest(
  url: string,
  options: HttpOptions = {}
): Promise<HttpResponse> {
  const start = Date.now();
  const {
    method = 'GET',
    headers = {},
    body,
    timeoutMs = 10000,
    followRedirects = true,
    maxRedirects = 5,
  } = options;

  return new Promise((resolve, reject) => {
    let redirectCount = 0;

    function doRequest(reqUrl: string) {
      const parsed = new URL(reqUrl);
      const isHttps = parsed.protocol === 'https:';
      const lib = isHttps ? https : http;

      const reqOptions: http.RequestOptions = {
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
        headers: {
          'User-Agent': 'SilentOps-Scanner/1.0',
          ...headers,
        },
        timeout: timeoutMs,
      };

      const req = lib.request(reqOptions, (res) => {
        // Handle redirects
        if (
          followRedirects &&
          res.statusCode &&
          res.statusCode >= 300 && res.statusCode < 400 &&
          res.headers.location &&
          redirectCount < maxRedirects
        ) {
          redirectCount++;
          const nextUrl = new URL(res.headers.location, reqUrl).toString();
          doRequest(nextUrl);
          return;
        }

        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers as Record<string, string | string[]>,
            body: Buffer.concat(chunks).toString('utf8'),
            timeMs: Date.now() - start,
          });
        });
        res.on('error', reject);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Request timeout after ${timeoutMs}ms: ${reqUrl}`));
      });
      req.on('error', reject);

      if (body) req.write(body);
      req.end();
    }

    doRequest(url);
  });
}

export async function httpGet(url: string, headers?: Record<string, string>): Promise<HttpResponse> {
  return httpRequest(url, { method: 'GET', headers });
}

export async function httpPost(url: string, body: string, headers?: Record<string, string>): Promise<HttpResponse> {
  return httpRequest(url, { method: 'POST', body, headers });
}

export async function headRequest(url: string): Promise<HttpResponse> {
  return httpRequest(url, { method: 'HEAD', timeoutMs: 5000, followRedirects: false });
}
