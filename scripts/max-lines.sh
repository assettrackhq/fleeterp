#!/bin/sh
# A source file over this many lines has more than one job in it. The number is
# the whole rule, so it lives here and not in a config a formatter would also
# read.
#
# Exempt, each for one reason:
# - tests: a test file is a list of cases, and splitting it buys no structure
# - generated files: written by a tool, never edited by hand
# - seed data: fixture-like rows, not a module with several responsibilities
# - metadata catalogue: declarative object and field metadata, read as data
#
# Files already over the limit today, left unchanged by this issue:
# - apps/api/src/db/seed.ts (1105 lines) — seed data
# - apps/api/src/db/catalogue/simCards.ts (420 lines) — metadata catalogue
# - apps/api/test/integration/sales.test.ts (872 lines) — test
limit=350
git ls-files '*.ts' '*.tsx' '*.mts' '*.cts' '*.mjs' '*.cjs' '*.js' '*.jsx' | grep -Ev \
	-e '(^|/)test/' \
	-e '\.(test|spec|stories)\.' \
	-e '\.gen\.' \
	-e '^apps/api/src/db/seed' \
	-e '^apps/api/src/db/catalogue(\.ts$|/)' |
	xargs wc -l |
	awk -v limit="$limit" '$2 != "total" && $1 > limit { printf "%s: %d lines, over %d\n", $2, $1, limit; over = 1 }
		END {
			if (over) {
				print ""
				print "Split the file by responsibility into components/, hooks/ and"
				print "utils/, or into a folder beside it, one file per job."
				exit 1
			}
		}'
