# Security policy

## Supported versions

Security fixes are made for the latest major version of `@tagshelf/alfred`. A fix is released as a new version on npm. Update to the newest version to get it.

## Report a vulnerability

Do not open a public issue or pull request for a security problem.

Send an email to `support@tagshelf.com` with "Security" in the subject.

Please include:

- The version of the library.
- The Node version.
- What happens.
- How to reproduce it.
- The impact, as you understand it.

Please do not include real API keys, tokens or customer documents. Use made-up values. If we need more detail, we will ask.

## What to expect

- We will acknowledge your report.
- We will fix the problem, or explain why we think it is not a vulnerability.
- If you want credit when the fix is released, tell us how to name you. If you prefer to stay anonymous, we will respect that.

## Using the library safely

- Keep API keys in environment variables or a secret store. Never put them in source code.
- The client never prints credentials when it is logged or serialized.
- The client refuses redirects to another host.
- Ids and file names that come from outside are encoded, or reduced to a bare name, before the client uses them.
