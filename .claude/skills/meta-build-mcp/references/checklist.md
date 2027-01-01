# Checklist

Walk this before calling a server done, and when judging one. **S** = the `check_tools.cjs` script of this skill checks it. The reason is there so you can decide when an item does not apply; then write down why.

## Tools

- [ ] Every tool is needed by at least one written request. _A tool nobody needs still costs room in every conversation._
- [ ] No two tools could both answer the same request. _Look-alikes cause wrong picks, more than the number of tools._
- [ ] Where a tool is hidden from some callers, a neighbour says who can do it. _Agents improvise when they find no way._
- [ ] No tool mixes reading with changing, or adding with deleting. _People allow or refuse per tool._
- [ ] **S** Names are verb and object, under 40 characters, letters, digits and underscores. _Clients add a prefix and cut or drop long names._
- [ ] **S** `title` and all four hints are set, and true. _Unset means destructive and open to the world._

## Descriptions and instructions

- [ ] The first sentence makes sense alone. _Search and short lists may show no more._
- [ ] It says when to choose the neighbour instead, where there is one.
- [ ] **S** No orders to the model and no "read this first". _Directories reject it, and it costs a long read on every small task._
- [ ] **S** Server instructions are under about 2,000 characters, the essential first, and hold only what no single tool can say. _Some clients cut them, some never pass them on._
- [ ] No text written by users ends up in a description or instruction.

## Input

- [ ] **S** Flat object; no either/or at the top level; optional instead of nullable.
- [ ] **S** No field for who is calling, which agent, or which role.
- [ ] Bad input gives an error that names the field and shows a correct value.

## Replies

- [ ] **S** Every list has a page size and a way to the next page; the reply gives the total or says there is more.
- [ ] List items are short; one tool gives one item in full.
- [ ] The largest reply on a realistic amount of data stays under about 30,000 characters, and most are under 5,000.
- [ ] Nothing is cut without saying so.
- [ ] No result is explained, with near matches where possible.
- [ ] The text is complete without structured data next to it.
- [ ] Every id comes with a name.

## Errors

- [ ] Each says what is wrong, whether something changed, and the next call.
- [ ] Refusals are tool results with the error flag set.
- [ ] Unexpected failures are general outside and detailed in the log, without tokens or content.

## Rights

- [ ] The caller comes from the verified login; rules compare account ids.
- [ ] Two users tested against every tool, including search, totals and errors.
- [ ] "Not there" and "not yours" give the same answer.
- [ ] Only logins issued for this server are accepted, and calls per person are limited.
- [ ] The way from private to public has a barrier that text in the data cannot pass.
- [ ] Text by other users is returned with its author, and nobody counts that label as protection.

## Robustness

- [ ] Calling twice does no harm, or the hint says it might.
- [ ] No state is kept between requests in the server's memory. _The next request may reach another copy, and a shared one has leaked data between users._
- [ ] Old and new protocol revisions were both tried against the running address.
- [ ] The saved `tools/list` is compared in the tests.
- [ ] Renamed tools still answer under the old name.

## Proof

- [ ] The written requests were run by a model and graded on the end state.
- [ ] Tried once by hand in each client that matters. _A test program does not cut, hide or ask permission the way real clients do._
