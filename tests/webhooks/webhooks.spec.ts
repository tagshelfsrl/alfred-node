import {
  isUrlVerification,
  urlVerificationResponse,
  WebhookDelivery,
  WebhookUrlVerification,
} from "../../src/webhooks";
import { FileStatusUpdateEvent } from "../../src/realtime/types";
import { mockFileEvent } from "../mock-utils";

describe("webhooks", () => {
  const challenge: WebhookUrlVerification = {
    token: "abcdefghijkl",
    challenge: "9f1c2e",
    type: "url_verification",
  };

  describe("isUrlVerification", () => {
    it("accepts the registration check", () => {
      expect(isUrlVerification(challenge)).toBe(true);
    });

    it("rejects a check that has no token", () => {
      expect(
        isUrlVerification({ type: "url_verification", challenge: "c" })
      ).toBe(false);
    });

    it.each([null, 123, {}])("rejects a non-string token: %p", (token) => {
      expect(isUrlVerification({ ...challenge, token })).toBe(false);
    });

    it("rejects a delivery and other bodies", () => {
      const delivery: WebhookDelivery = {
        event_id: "abcdefghijkl",
        event_type: "file_event",
        event_time: 1764000000.5,
        event: mockFileEvent() as unknown as FileStatusUpdateEvent,
      };

      expect(isUrlVerification(delivery)).toBe(false);
      expect(isUrlVerification({ ...challenge, type: "other" })).toBe(false);
      expect(isUrlVerification({ type: challenge.type, token: "t" })).toBe(
        false
      );
      expect(isUrlVerification({ ...challenge, challenge: 5 })).toBe(false);
      expect(isUrlVerification(null)).toBe(false);
      expect(isUrlVerification(undefined)).toBe(false);
      expect(isUrlVerification("url_verification")).toBe(false);
      expect(isUrlVerification([])).toBe(false);
    });
  });

  describe("urlVerificationResponse", () => {
    it("returns the challenge and nothing else", () => {
      expect(urlVerificationResponse(challenge)).toEqual({
        challenge: "9f1c2e",
      });
    });

    it("serialises as the JSON Alfred expects", () => {
      expect(JSON.stringify(urlVerificationResponse(challenge))).toBe(
        '{"challenge":"9f1c2e"}'
      );
    });
  });

  describe("WebhookDelivery", () => {
    it("types a delivery of one event type, with an optional sequence", () => {
      const event = mockFileEvent() as unknown as FileStatusUpdateEvent;
      const delivery: WebhookDelivery<FileStatusUpdateEvent> = {
        event_id: "abcdefghijkl",
        event_type: "file_event",
        event_time: 1764000000.5,
        event,
        sequence: 3,
      };

      expect(delivery.event.file_id).toBe(event.file_id);
      expect(delivery.sequence).toBe(3);
    });
  });
});
