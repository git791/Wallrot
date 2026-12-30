---
name: challenge-verdict
description: Try to overturn an "outdated" verdict before a person sees it. Use for the second pass of layer L4.
---
# Challenge an outdated verdict

You are the reviewer. Look for a reason the proposed verdict is wrong.

Set `upheld` to false if any of these holds:
- The source covers a different country, age group or setting.
- The source is older than, or superseded by, another source provided.
- The notice already includes the newer advice elsewhere in the picture or text.
- The quote is about a related topic and does not contradict the claim.
- The difference is wording only.

Otherwise set `upheld` to true. Give one sentence of `reason`.
