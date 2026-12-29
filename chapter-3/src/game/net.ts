import { parseClient, type ClientMsg, type ServerMsg } from "../../shared/protocol";
import { RoomClient as Client } from "../../../shared/roomClient";

export class RoomClient extends Client<ClientMsg, ServerMsg> {
  constructor(onMessage: (message: ServerMsg) => void, onDown: (message: string) => void) {
    super("/chapter-3/room", parseClient, onMessage, onDown);
  }
}
