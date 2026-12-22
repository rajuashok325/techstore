const test = require("node:test");
const assert = require("node:assert/strict");
const { safeProduct, validateText } = require("./assistant");

test("AI request text is bounded and non-empty", () => {
    assert.equal(validateText("  help me choose  ", "message", 30), null);
    assert.match(validateText(" ", "message", 30), /non-empty/);
    assert.match(validateText("x".repeat(31), "message", 30), /at most 30/);
});

test("AI product context includes only authoritative catalog fields", () => {
    const result = safeProduct({
        id: 8,
        name: "Example",
        price: null,
        availability: "unknown",
        privateField: "must not pass through"
    });
    assert.equal(result.price, null);
    assert.equal(result.availability, "unknown");
    assert.equal("privateField" in result, false);
});
