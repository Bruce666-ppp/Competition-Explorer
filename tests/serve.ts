import { preview } from "vite";
export default async function start() {
  const server = await preview({
    base: "/Competition-Explorer/",
    preview: { host: "127.0.0.1", port: 4187, strictPort: true },
  });
  return async () => {
    await server.close();
  };
}
