const autocannon = require('autocannon');

class PerformanceRunner {
    /**
     * Runs a load test against a target URL.
     * @param {object} options
     * @param {string} options.url - Target URL
     * @param {string} options.method - GET, POST, etc.
     * @param {number} options.connections - Concurrent connections
     * @param {number} options.duration - Test duration in seconds
     */
    async runLoadTest(options) {
        console.log(`[Performance] Starting load test on ${options.url}`);

        return new Promise((resolve, reject) => {
            const instance = autocannon({
                url: options.url,
                method: options.method || 'GET',
                connections: parseInt(options.connections) || 10,
                duration: parseInt(options.duration) || 10,
                pipelining: 1,
                workers: 1
            }, (err, result) => {
                if (err) {
                    console.error('[Performance] Test failed:', err);
                    reject(err);
                } else {
                    console.log('[Performance] Test completed.');
                    resolve(this._processResults(result));
                }
            });

            // Ensure we handle basic errors
            process.once('SIGINT', () => {
                instance.stop();
            });
        });
    }

    _processResults(result) {
        return {
            url: result.url,
            duration: result.duration,
            requests: {
                total: result.requests.total,
                average: result.requests.average,
                p99: result.latency.p99
            },
            latency: {
                average: result.latency.average,
                max: result.latency.max
            },
            throughput: {
                average: result.throughput.average,
                max: result.throughput.max
            },
            errors: result.errors,
            timeouts: result.timeouts
        };
    }
}

module.exports = new PerformanceRunner();
