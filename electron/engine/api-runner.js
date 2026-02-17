const https = require('https');
const http = require('http');

class ApiTestingEngine {
    /**
     * Executes an API request.
     * @param {object} options
     * @param {string} options.method - GET, POST, PUT, DELETE, etc.
     * @param {string} options.url - The full URL
     * @param {object} options.headers - Key-value pair options
     * @param {string|object} options.body - Request body
     */
    async makeRequest({ method, url, headers, body }) {
        console.log(`[API Engine] ${method} ${url}`);

        return new Promise((resolve, reject) => {
            const lib = url.startsWith('https') ? https : http;

            const req = lib.request(url, {
                method,
                headers
            }, (res) => {
                let data = '';
                const startTime = Date.now();

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    const duration = Date.now() - startTime;
                    resolve({
                        status: res.statusCode,
                        statusText: res.statusMessage,
                        headers: res.headers,
                        data: this.tryParseJson(data),
                        duration
                    });
                });
            });

            req.on('error', (e) => {
                console.error(`[API Engine] Request Failed: ${e.message}`);
                reject({ error: e.message });
            });

            if (body) {
                if (typeof body === 'object') {
                    req.write(JSON.stringify(body));
                } else {
                    req.write(body);
                }
            }

            req.end();
        });
    }

    tryParseJson(str) {
        try {
            return JSON.parse(str);
        } catch (e) {
            return str;
        }
    }
}

module.exports = new ApiTestingEngine();
