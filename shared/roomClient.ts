export class RoomClient<ClientMsg, ServerMsg extends { t: string }> {
  private ws: WebSocket | null = null;
  open = false;

  constructor(
    private readonly path: string,
    private readonly parse: (raw: unknown) => ClientMsg | null,
    private readonly onMessage: (message: ServerMsg) => void,
    private readonly onDown: (message: string) => void,
  ) {}

  connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const url = `${protocol}://${location.host}${this.path}`;
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url);
      this.ws = ws;
      const fail = (message: string) => {
        if (settled) {
          this.onDown(message);
          return;
        }
        settled = true;
        reject(new Error(message));
      };
      ws.onopen = () => {
        this.open = true;
        settled = true;
        resolve();
      };
      ws.onerror = () => fail("The room server isn't answering. Solo play still works.");
      ws.onclose = () => {
        this.open = false;
        fail("The room connection closed.");
      };
      ws.onmessage = (event) => {
        if (typeof event.data !== "string" || event.data.length > 8000) return;
        try {
          const parsed = JSON.parse(event.data) as unknown;
          if (!parsed || typeof parsed !== "object") return;
          const message = parsed as ServerMsg;
          if (
            message.t === "error" ||
            message.t === "welcome" ||
            message.t === "progress" ||
            message.t === "peer" ||
            message.t === "peer-left" ||
            message.t === "ping"
          ) {
            this.onMessage(message);
          }
        } catch {
          /* ignore malformed room traffic */
        }
      };
    });
  }

  send(message: ClientMsg): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!this.parse(message)) return;
    this.ws.send(JSON.stringify(message));
  }
}
