"use strict";

exports.isomorphicDecode = (input) => {
  return Array.from(input, (byte) => String.fromCodePoint(byte)).join("");
};

exports.forgivingBase64Decode = (data) => {
  let asString;
  try {
    asString = atob(data);
  } catch {
    return null;
  }

  return Uint8Array.from(asString, (c) => c.codePointAt(0));
};
