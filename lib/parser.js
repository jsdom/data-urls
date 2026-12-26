"use strict";
const { MIMEType } = require("whatwg-mimetype");
const { parseURL, serializeURL, percentDecodeString } = require("whatwg-url");
const { isomorphicDecode, forgivingBase64Decode } = require("./utils.js");

module.exports = (stringInput) => {
  const urlRecord = parseURL(stringInput);

  if (urlRecord === null) {
    return null;
  }

  return module.exports.fromURLRecord(urlRecord);
};

// https://fetch.spec.whatwg.org/#data-url-processor
module.exports.fromURLRecord = (urlRecord) => {
  if (urlRecord.scheme !== "data") {
    return null;
  }

  const input = serializeURL(urlRecord, true).substring("data:".length);

  // Trimming the MIME type doesn't affect `position`, so we can check for a missing comma first.
  const position = input.indexOf(",");
  if (position === -1) {
    return null;
  }

  // A serialized URL contains only printable ASCII, so `trim()` strips only U+0020 SPACE
  // and `/i` below gives an ASCII case-insensitive match.
  let mimeType = input.substring(0, position).trim();

  const encodedBody = input.substring(position + 1);

  let body = percentDecodeString(encodedBody);

  const base64FlagStart = mimeType.search(/; *base64$/iu);
  if (base64FlagStart !== -1) {
    const stringBody = isomorphicDecode(body);
    body = forgivingBase64Decode(stringBody);

    if (body === null) {
      return null;
    }

    // Remove `base64`, any preceding spaces, and the semicolon in one step.
    mimeType = mimeType.substring(0, base64FlagStart);
  }

  if (mimeType.startsWith(";")) {
    mimeType = `text/plain${mimeType}`;
  }

  const mimeTypeRecord = MIMEType.parse(mimeType) ?? new MIMEType("text/plain;charset=US-ASCII");

  return {
    mimeType: mimeTypeRecord,
    body,
  };
};
