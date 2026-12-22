function amountToCents(value) {
    const text = String(value);
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const [whole, fraction = ""] = text.split(".");
    return BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
}

function centsToAmount(cents) {
    return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

module.exports = { amountToCents, centsToAmount };
