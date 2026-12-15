export interface DerivTick {
  symbol: string;
  quote: number;
  epoch: number;
  formatted: string;
}

export class DerivMarketData {
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private symbols = new Set<string>();

  constructor(
    private readonly onTick: (tick: DerivTick) => void,
    private readonly onStatus: (status: "connecting" | "live" | "disconnected") => void = () => {},
  ) {}

  connect(symbols: string[]) {
    this.symbols = new Set(symbols);
    const appId = import.meta.env.VITE_DERIV_APP_ID ?? "1089";
    const baseUrl = import.meta.env.VITE_DERIV_WEBSOCKET_URL ?? "wss://ws.derivws.com/websockets/v3";
    this.socket?.close();
    this.onStatus("connecting");
    this.socket = new WebSocket(`${baseUrl}?app_id=${encodeURIComponent(appId)}`);
    this.socket.onopen = () => {
      this.onStatus("live");
      this.symbols.forEach((symbol) => this.socket?.send(JSON.stringify({ ticks: symbol, subscribe: 1 })));
    };
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (!message.tick) return;
        const quote = Number(message.tick.quote);
        const epoch = Number(message.tick.epoch);
        if (!Number.isFinite(quote) || !Number.isFinite(epoch) || quote <= 0) return;
        this.onTick({
          symbol: String(message.tick.symbol),
          quote,
          epoch,
          formatted: quote.toFixed(5),
        });
      } catch {
        // Ignore malformed frames; connection health remains observable through reconnects.
      }
    };
    this.socket.onclose = () => {
      this.onStatus("disconnected");
      if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => this.connect([...this.symbols]), 3000);
    };
  }

  disconnect() {
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.socket?.close();
    this.socket = null;
  }
}
