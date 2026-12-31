const http = require("http");
const next = require("next");

const dev = true;
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number.parseInt(process.env.PORT || "7483", 10);

process.title = "homestock";

const app = next({
  dev,
  dir: process.cwd(),
  hostname,
  port
});

const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => handle(req, res));
    server.listen(port, hostname, () => {
      process.title = "homestock";
      console.log(`> Ready on http://homestock.localhost:${port} (bound to http://${hostname}:${port})`);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
