export class ComfyWebSocket {
  private ws: WebSocket | null = null;
  private onProgressCallback: ((progress: string) => void) | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  connect(clientId: string, onProgress: (progress: string) => void): () => void {
    this.onProgressCallback = onProgress;
    this.connectWebSocket(clientId);
    return () => this.cleanup();
  }

  private connectWebSocket(clientId: string): void {
    try {
      if (typeof window === 'undefined') return;

      // Choose ws vs wss depending on current page protocol to avoid mixed-content blocks
      const pageIsSecure = window.location.protocol === 'https:';
  const host = 'compute-01.colab.duke.edu:4560';
      const path = `/ws?clientId=${clientId}`;
  // Force ws for the known compute host (server expects ws not wss)
  const preferredScheme = host.includes('compute-01.colab.duke.edu') ? 'ws' : (pageIsSecure ? 'wss' : 'ws');
      const fallbackScheme = pageIsSecure ? 'ws' : 'wss';

      const buildUrl = (scheme: string) => `${scheme}://${host}${path}`;

      const tryConnect = (scheme: string) => {
        const url = buildUrl(scheme);
        console.debug(`ComfyWebSocket: attempting connect to ${url}`);
        return new WebSocket(url);
      };

  // Try preferred scheme first
  this.ws = tryConnect(preferredScheme);

  // Track whether we've attempted the fallback scheme yet
  let fallbackAttempted = false;

      this.ws.onopen = () => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          // Send auth header token as first message if required by server
          try {
            this.ws?.send('Basic aW1hZ2UtZ2VuZXJhdG9yLXdlYmFwcDpJNnVSa0YxMW9xd3BFcmxVb3p5RA==');
          } catch (err) {
            console.warn('ComfyWebSocket: failed to send auth message on open', err);
          }
          this.reconnectAttempts = 0;
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'execution_status') {
            this.onProgressCallback?.(data.data.status_str);
          }
        } catch (error) {
          console.warn('Failed to parse WebSocket message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.warn('ComfyWebSocket error on socket:', error);
        // If we haven't tried fallback yet, attempt it once immediately
        if (!fallbackAttempted) {
          fallbackAttempted = true;
          console.info('ComfyWebSocket: attempting fallback scheme');
          try {
            this.ws = tryConnect(fallbackScheme);
          } catch (err) {
            console.warn('ComfyWebSocket: fallback connect failed synchronously', err);
            this.attemptReconnect(clientId);
          }
          return;
        }

        // Otherwise fall back to reconnect logic
        this.attemptReconnect(clientId);
      };

      this.ws.onclose = () => {
        console.info('ComfyWebSocket: connection closed, attempting reconnect/fallback');
        this.attemptReconnect(clientId);
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
    }
  }

  private attemptReconnect(clientId: string): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 10000);
      
      this.reconnectTimeout = setTimeout(() => {
        console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        this.connectWebSocket(clientId);
      }, delay);
    } else {
      console.warn('Max reconnection attempts reached');
      this.onProgressCallback?.('WebSocket connection failed');
    }
  }

  private cleanup(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}