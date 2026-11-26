# Page CSS can override custom properties declared on the shadow host

Source: CSS Cascade Level 5, [cascade sorting order](https://drafts.csswg.org/css-cascade-5/#cascade-sort) and [the `all` shorthand](https://drafts.csswg.org/css-cascade-5/#all-shorthand), read 2026-11-26.

For normal author declarations on a shadow host, the outer document's declaration wins over an inner `:host` declaration. Important declarations reverse the context ordering. The `all` shorthand does not reset custom properties.

Why it matters: a closed shadow root and `all: initial` do not isolate theme variables declared on the host from a page rule that directly matches the host. A variable that is merely inherited by the host from the document root is a different case.

How to apply: set private overlay tokens on an element inside the shadow root. When verifying style isolation, include a fixture where an ordinary page selector such as `div` assigns a conflicting token directly to the host.
