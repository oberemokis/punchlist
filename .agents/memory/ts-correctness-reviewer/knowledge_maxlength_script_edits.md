# `maxlength` does not limit script edits

Source: MDN `maxlength` attribute page (HTML spec `attr-textarea-maxlength`),
checked 2026-11-30 while reviewing the options-page marker buttons.

- `maxlength` stops only user input. Script edits such as setting `.value`,
  `setRangeText()` or `execCommand`-free insertions can make the value longer
  than the limit.
- Constraint validation (`tooLong`) applies only after a user edit, so the
  form still submits and the `submit` handler sees the too-long value.

Why it matters: a button that inserts text into a field limited with
`maxlength` can push the value past the stored-data limit. Hand-written
parsers then reject it, often with an error message written for a different
cause.

How to apply: for each scripted insertion into a field limited with
`maxlength`, check what happens at the limit. Either refuse the insertion or
keep a distinct length error in the save path. Do not rely on the browser
check.
