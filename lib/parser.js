"use strict";
const { MIMEType } = require("whatwg-mimetype");
const { parseURL, serializeURL, percentDecodeString } = require("whatwg-url");
const {
  stripLeadingAndTrailingASCIIWhitespace,
  isomorphicDecode,
  forgivingBase64Decode,
} = require("./utils.js");

// Linear-time equivalent of the regexp /(.*); *[Bb][Aa][Ss][Ee]64$/u (not
// anchored at the start, `.` excludes line terminators). The suffix is
// matched from the end so that no backtracking over the MIME type is needed,
// which avoids quadratic time on long inputs without a base64 suffix.
// Returns the captured group 1, or null when there is no match.
const LINE_TERMINATORS = new Set(["\n", "\r", "\u2028", "\u2029"]);
function matchBase64Flag(mimeType) {
  const end = mimeType.length;
  const token = "base64";
  if (end < token.length) {
    return null;
  }
  // ASCII-only, case-insensitive comparison of the final "base64".
  for (let i = 0; i < token.length; ++i) {
    const c = mimeType[end - token.length + i];
    if (c !== token[i] && c !== token[i].toUpperCase()) {
      return null;
    }
  }
  // Zero or more U+0020 spaces, then the ";" that must precede them.
  let pos = end - token.length;
  while (pos > 0 && mimeType[pos - 1] === " ") {
    --pos;
  }
  if (pos < 1 || mimeType[pos - 1] !== ";") {
    return null;
  }
  const semicolon = pos - 1;
  // Group 1 cannot contain a line terminator; the match starts right after
  // the last one before the ";" (the leftmost start the regexp would find).
  let start = semicolon;
  while (start > 0 && !LINE_TERMINATORS.has(mimeType[start - 1])) {
    --start;
  }
  return mimeType.slice(start, semicolon);
}

module.exports = (stringInput) => {
  const urlRecord = parseURL(stringInput);

  if (urlRecord === null) {
    return null;
  }

  return module.exports.fromURLRecord(urlRecord);
};

module.exports.fromURLRecord = (urlRecord) => {
  if (urlRecord.scheme !== "data") {
    return null;
  }

  const input = serializeURL(urlRecord, true).substring("data:".length);

  let position = 0;

  let mimeType = "";
  while (position < input.length && input[position] !== ",") {
    mimeType += input[position];
    ++position;
  }
  mimeType = stripLeadingAndTrailingASCIIWhitespace(mimeType);

  if (position === input.length) {
    return null;
  }

  ++position;

  const encodedBody = input.substring(position);

  let body = percentDecodeString(encodedBody);

  // Equivalent to /(.*); *[Bb][Aa][Ss][Ee]64$/u, without its quadratic backtracking.
  const mimeTypeBase64Group = matchBase64Flag(mimeType);
  if (mimeTypeBase64Group !== null) {
    const stringBody = isomorphicDecode(body);
    body = forgivingBase64Decode(stringBody);

    if (body === null) {
      return null;
    }
    mimeType = mimeTypeBase64Group;
  }

  if (mimeType.startsWith(";")) {
    mimeType = `text/plain${mimeType}`;
  }

  let mimeTypeRecord;
  try {
    mimeTypeRecord = new MIMEType(mimeType);
  } catch {
    mimeTypeRecord = new MIMEType("text/plain;charset=US-ASCII");
  }

  return {
    mimeType: mimeTypeRecord,
    body,
  };
};
