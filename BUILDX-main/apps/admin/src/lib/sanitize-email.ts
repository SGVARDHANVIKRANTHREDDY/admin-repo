import "server-only";
import sanitizeHtml from "sanitize-html";

/**
 * Inbound HTML is hostile. We sanitise server-side AND render inside a sandboxed iframe (no scripts,
 * no same-origin). The admin CSP is inherited by srcdoc frames, so remote images/tracking pixels
 * are blocked too (img-src only allows our CDN).
 */
export function sanitizeEmailHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      "img",
      "span",
      "font",
      "center",
      "style",
    ]),
    allowedAttributes: {
      "*": ["style", "align", "width", "height", "bgcolor", "color", "dir"],
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      td: ["colspan", "rowspan", "valign"],
      th: ["colspan", "rowspan", "valign"],
      font: ["face", "size", "color"],
    },
    allowedSchemes: ["http", "https", "mailto", "cid"],
    allowVulnerableTags: true, // <style> only; scripts are still stripped and the iframe has no script rights
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        target: "_blank",
        rel: "noopener noreferrer nofollow",
      }),
    },
  });
}

export function emailFrameDoc(bodyHtml: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:12px;color:#111;word-break:break-word}img{max-width:100%;height:auto}</style></head><body>${bodyHtml}</body></html>`;
}
