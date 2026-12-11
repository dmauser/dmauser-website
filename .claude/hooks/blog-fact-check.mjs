// PostToolUse hook: when a blog post is created or edited, remind Claude to run the
// blog-fact-checker subagent on it before finishing the turn.
let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(raw); } catch { return; }
  const file = String(input?.tool_input?.file_path || '').replace(/\\/g, '/');
  if (!/\/src\/content\/blog\/[^/].*\.mdx?$/i.test(file)) return;
  const post = file.slice(file.indexOf('src/content/blog/'));
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext:
        `Blog post changed: ${post}. Before you finish this turn, and before any commit or push of it, ` +
        `run the blog-fact-checker subagent on ${post} (tell it which sections changed), then report its ` +
        `findings to the user. Run it once after your last edit to the post, not after every edit.`,
    },
  }));
});
