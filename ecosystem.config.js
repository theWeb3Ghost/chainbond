// PM2 cluster mode - alternative to Docker for VPS deployments.
// pm2 start ecosystem.config.js && pm2 save
module.exports = {
  apps: [
    {
      name: "chainbond",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: "max", // one per CPU core - built-in load balancing
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
      },
      error_file: "logs/error.log",
      out_file: "logs/out.log",
      merge_logs: true,
      max_memory_restart: "512M",
    },
  ],
};
