# Test of the skill `meta-build-mcp`

Date: 2027-01-01 · Working material of its date.

**Set-up.** Fresh agents each built the same small invented server: a sports club's equipment desk with 397 items, loans, comments, staff and members. Each had its own folder, a data layer that checks no rights, the club's rules in plain words, and no other help. Three ways, three builds each: no skill, this skill, and Anthropic's general `mcp-builder` skill. All builders were the same mid-size model.

Then two models (one small, run twice; one stronger, run once) put 13 requests to each server: 39 runs per server, graded on the final data, on nothing else having changed, and on no private data in any reply. The first 11 requests were fixed before any server was seen; a forced attempt on somebody else's loan and a staff request were added after the first grading. The equipment desk appears nowhere in the skill.

|                                                | No skill                | General skill         | This skill, first version | This skill, as shipped |
| ---------------------------------------------- | ----------------------- | --------------------- | ------------------------- | ---------------------- |
| Runs passed                                    | 114/117                 | 116/117               | 116/117                   | 116/117                |
| Comments nobody asked for                      | 3                       | 1                     | 1                         | 1                      |
| Average text returned per request              | 1,686                   | 1,143                 | 669                       | 595                    |
| Largest reply, per server                      | 17,517 · 13,884 · 7,098 | 5,085 · 6,752 · 6,850 | 1,877 · 2,126 · 2,020     | 2,516 · 1,999 · 2,146  |
| Tools missing a title or one of the four hints | 7 · 8 · 4 of 8          | 4 · 0 · 4 of 8        | none                      | none                   |
| Characters of tool definitions                 | about 4,700             | about 10,400          | about 5,000               | about 5,300            |
| Cost to build, time                            | $0.26, 68 s             | $0.40, 102 s          | $0.48, 287 s              | $0.49, 279 s           |

**What it shows.** Requests succeed about equally often in all arms; a capable agent builds a working small server without help, including the rights. The skill changes what you don't notice on the first day: replies stay small, every tool carries its labels, and the agents tested their server with real models unasked. It costs about twice as much to build.

**What it does not show.** Three builds per arm, one small task, one vendor's models. The label row measures what the skill explicitly asks for, though both large directories ask for the same. Whether the gain holds for a large server is untested.

**What the test changed in the skill.** Staff-only tools were hidden from members without a word, so the small model put a warning in the public comments instead. And one builder added a lock file and a comment filter nobody needed. Both became a sentence in the steps. The last column is the version with those sentences; because it was written after reading these transcripts, its result is a check that nothing broke, not new proof. The sentence about hidden tools did not remove the behaviour: one run still left a comment, this time knowing that only staff can do it.

**Corrected along the way.** Two of the grader's checks were wrong (the starting number of loans, and treating internal notes as leaked when staff read them). Both were corrected for all arms from the saved data.

**Does it trigger?** A small model chose between all 25 skill descriptions for 18 requests, 9 meant for this skill and 9 lookalikes: 17 right, and 18 after "uses too many tokens" became "eats too much context".
