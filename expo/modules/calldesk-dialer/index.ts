import { type NativeModule, requireOptionalNativeModule } from "expo";

export interface CurrentCall {
  id: string;
  number: string;
  direction: "outgoing" | "incoming";
  state: "dialing" | "ringing" | "active" | "holding" | "disconnected";
  startedAt: number;
  connectedAt: number | null;
  endedAt: number | null;
  disconnectCause: string | null;
  muted: boolean;
  speaker: boolean;
}

type Events = { onCallChanged: (call: CurrentCall) => void };

declare class CalldeskDialerModule extends NativeModule<Events> {
  isDefaultDialer(): Promise<boolean>;
  requestDefaultDialer(): Promise<boolean>;
  placeCall(number: string): Promise<void>;
  answer(): Promise<void>;
  reject(): Promise<void>;
  hangUp(): Promise<void>;
  setMuted(on: boolean): Promise<void>;
  setSpeaker(on: boolean): Promise<void>;
  sendDtmf(digit: string): Promise<void>;
  setHold(on: boolean): Promise<void>;
  getCurrentCall(): Promise<CurrentCall | null>;
}

/** Null on the web, iOS and builds made before the module was added. */
export default requireOptionalNativeModule<CalldeskDialerModule>("CalldeskDialer");
