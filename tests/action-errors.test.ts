import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ACTION_ERRORS, actionErrorCode, actionErrorMessage } from "../lib/action-errors.ts";

test("domain errors round-trip through stable codes", () => {
  for (const file of ["items", "variants", "batches", "inventory", "shopping", "uploads", "actions"]) {
    const source = readFileSync(new URL(`../lib/${file}.ts`, import.meta.url), "utf8");
    const messages = new Set<string>();
    for (const line of source.split("\n")) {
      if (!/new (?:\w*Mutation)?Error\(|shortageMessage:|cleanDate\(input|const suggestionGone|ActionError\(|shoppingError\(|return \{ error:|The image could not be saved/.test(line)) continue;
      for (const [, message] of line.matchAll(/"([^"]+\.)"/g)) messages.add(message);
    }
    assert.ok(messages.size > 0, file);
    for (const message of messages) {
      const code = actionErrorCode(message);
      assert.notEqual(code, "genericError", message);
      assert.equal(actionErrorMessage(code), message);
    }
  }
  for (const [code, message] of Object.entries(ACTION_ERRORS)) {
    assert.match(code, /^[a-z][a-zA-Z0-9]*$/);
    assert.equal(actionErrorCode(message), code);
  }
});

test("unknown messages are generic and forged query values are ignored", () => {
  assert.equal(actionErrorCode("private disk failure"), "genericError");
  for (const value of [undefined, null, "", "__proto__", "constructor", "toString", "Item not found.", "<script>"]) {
    assert.equal(actionErrorMessage(value), null);
  }
});
