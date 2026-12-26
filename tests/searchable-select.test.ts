// The searchable select must keep the form contract even while closed:
// a real native <select name> with the current value is always in the DOM,
// because server-action and GET forms serialize that element.
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SearchableSelect } from "../components/searchable-select";

const options = [
  { value: "", label: "All countries" },
  { value: "ID", label: "Indonesia" },
  { value: "JP", label: "Japan" },
];

test("form fields keep a native select with name and value while closed", () => {
  const html = renderToStaticMarkup(
    createElement(SearchableSelect, {
      name: "country",
      form: "search-form",
      options,
      value: "JP",
      onChange: () => {},
      ariaLabel: "Country",
    }),
  );
  assert.match(html, /<select[^>]*name="country"/);
  assert.match(html, /form="search-form"/);
  assert.match(html, /<option value="JP" selected[^>]*>Japan/);
  assert.match(html, /aria-haspopup="listbox"[^>]*aria-expanded="false"/);
  assert.match(html, /Japan/); // trigger shows the selected label
  // Panel (search box) only exists when open → never server-rendered.
  assert.doesNotMatch(html, /Search…|type="search"|role="listbox"/);
});

test("uncontrolled fields seed from defaultValue and follow option lists", () => {
  const html = renderToStaticMarkup(
    createElement(SearchableSelect, {
      name: "phoneCountryCode",
      defaultValue: "+62",
      options: [
        { value: "+62", label: "+62 ID" },
        { value: "+65", label: "+65 SG" },
      ],
    }),
  );
  assert.match(html, /<option value="\+62" selected[^>]*>\+62 ID/);
  assert.match(html, /\+62 ID/);
});

test("unknown values fall back to a selectable option instead of a dead select", () => {
  const html = renderToStaticMarkup(
    createElement(SearchableSelect, {
      value: "REMOVED",
      onChange: () => {},
      options,
    }),
  );
  // First enabled option wins so the hidden select never holds a value the
  // options list cannot submit.
  assert.match(html, /<option value="" selected/);
});

test("disabled placeholder stays visible but unselected in uncontrolled mode", () => {
  const html = renderToStaticMarkup(
    createElement(SearchableSelect, {
      defaultValue: "",
      options: [
        { value: "", label: "Select a service", disabled: true },
        { value: "FAST_TRACK", label: "Fast Track" },
      ],
      placeholder: "Select a service",
    }),
  );
  assert.match(html, /<option value="" disabled[^>]*selected/);
  assert.match(html, /Select a service/);
});