const path = require("node:path");

const services = [
    ["techstore-authentication", "authentication", 3001],
    ["techstore-user", "user", 3002],
    ["techstore-product", "product", 3003],
    ["techstore-order", "order", 3004]
];

module.exports = {
    apps: services.map(([name, service, port]) => ({
        name,
        script: "server.js",
        cwd: path.join(__dirname, "backend", "services", service),
        instances: 1,
        exec_mode: "fork",
        autorestart: true,
        max_restarts: 10,
        restart_delay: 3000,
        max_memory_restart: "512M",
        kill_timeout: 10000,
        listen_timeout: 10000,
        time: true,
        out_file: `/var/log/techstore/${service}-out.log`,
        error_file: `/var/log/techstore/${service}-error.log`,
        merge_logs: true,
        env: {
            NODE_ENV: "production",
            PORT: String(port),
            SERVICE_HOST: "127.0.0.1"
        }
    }))
};
