import { readFile, writeFile } from "node:fs/promises";
import { JSDOM } from "jsdom";

const sourcePath = new URL("../src/features/calculator/legacy-markup.ts", import.meta.url);
const outputPath = new URL("../src/features/calculator/legacy-elements.ts", import.meta.url);
const source = await readFile(sourcePath, "utf8");
const json = source.slice(source.indexOf("=") + 1, source.lastIndexOf("as const")).trim();
const fragments = JSON.parse(json);

const propertyNames = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  maxlength: "maxLength",
  colspan: "colSpan",
  rowspan: "rowSpan",
  cellpadding: "cellPadding",
  cellspacing: "cellSpacing",
  viewbox: "viewBox",
  fillrule: "fillRule",
  cliprule: "clipRule",
  strokewidth: "strokeWidth",
  strokeLinecap: "strokeLinecap",
  strokeLinejoin: "strokeLinejoin",
  autocomplete: "autoComplete",
  inputmode: "inputMode",
  novalidate: "noValidate",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "fill-opacity": "fillOpacity",
  "stroke-width": "strokeWidth",
};
const booleanAttributes = new Set([
  "checked", "selected", "disabled", "multiple", "required", "readonly", "autofocus", "hidden", "open", "novalidate",
]);

function styleObject(value) {
  const style = {};
  for (const declaration of value.split(";")) {
    const [rawName, ...rest] = declaration.split(":");
    if (!rawName || rest.length === 0) continue;
    const name = rawName.trim().replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    style[name] = rest.join(":").trim();
  }
  return style;
}

function emit(node) {
  if (node.nodeType === 3) return JSON.stringify(node.nodeValue ?? "");
  if (node.nodeType !== 1) return null;
  const tag = node.localName;
  const props = {};
  for (const attribute of Array.from(node.attributes)) {
    const originalName = attribute.name;
    const lowerName = originalName.toLowerCase();
    let name = propertyNames[lowerName] ?? originalName;
    if (lowerName === "checked") name = "defaultChecked";
    else if (lowerName === "selected") continue;
    if (lowerName === "value" && ["input", "textarea"].includes(tag)) name = "defaultValue";
    if (lowerName === "style") props[name] = styleObject(attribute.value);
    else if (booleanAttributes.has(lowerName)) props[name] = true;
    else props[name] = attribute.value;
  }
  const stripTableWhitespace = new Set(["table", "thead", "tbody", "tfoot", "tr", "colgroup"]).has(tag);
  const children = Array.from(node.childNodes)
    .filter((child) => !stripTableWhitespace || child.nodeType !== 3 || child.nodeValue?.trim())
    .map(emit)
    .filter((child) => child !== null);
  const propsText = JSON.stringify(props);
  return children.length === 0
    ? `createElement(${JSON.stringify(tag)}, ${propsText})`
    : `createElement(${JSON.stringify(tag)}, ${propsText}, ${children.join(", ")})`;
}

const entries = Object.entries(fragments).map(([key, html]) => {
  const document = new JSDOM(`<body>${html}</body>`).window.document;
  const elements = Array.from(document.body.childNodes).map(emit).filter((value) => value !== null);
  document.defaultView?.close();
  return `  ${JSON.stringify(key)}: ${elements.length === 1 ? elements[0] : `createElement("div", null, ${elements.join(", ")})`},`;
});
await writeFile(outputPath, `import { createElement } from "react";\n\nexport const legacyElements = {\n${entries.join("\n")}\n} as const;\n`);
