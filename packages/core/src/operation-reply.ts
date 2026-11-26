import { openMessage } from "./message-envelope.ts";
import { failure, type ParseResult, success } from "./parse-result.ts";

export interface OperationReply {
  readonly type: "operation:reply";
  readonly accepted: boolean;
}

export function parseOperationReply(value: unknown): ParseResult<OperationReply> {
  const opened = openMessage(value);
  if (!opened.ok) return opened;
  if (opened.value.type !== "operation:reply") return failure("type");

  const { accepted } = opened.value.fields;
  if (typeof accepted !== "boolean") return failure("accepted");
  return success({ type: "operation:reply", accepted });
}
