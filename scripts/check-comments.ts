import { execFileSync } from "node:child_process";
import ts from "typescript";

type Comment = { line: number; text: string };

const CODE_FILE = /\.(rs|tsx?|m?js)$/;
const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const RUST_TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\bb?r(#*)"[\s\S]*?"\1|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[^\n]+?|[^\\'\n])'/g;

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });

function findComments(file: string, code: string): Comment[] {
  const found = new Map<number, string>();
  if (file.endsWith(".rs")) {
    for (const { 0: token, index } of code.matchAll(RUST_TOKEN)) {
      if (token.startsWith("/")) found.set(index, token);
    }
  } else {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest);
    const visit = (node: ts.Node) => {
      if (ts.isJSDoc(node)) return;
      const children = node.getChildren(source);
      if (children.length) return children.forEach(visit);
      for (const match of code.slice(node.pos, node.getStart(source)).matchAll(COMMENT)) {
        found.set(node.pos + match.index, match[0]);
      }
    };
    visit(source);
  }
  return [...found].map(([at, text]) => ({ line: code.slice(0, at).split("\n").length, text: text.trim() }));
}

const [head = "HEAD", target = "origin/v4"] = process.argv.slice(2);
const base = git("merge-base", target, head).trim();
const changed = git("diff", "--no-renames", "--name-status", "-z", base, head).split("\0");

const before: string[] = [];
const after: (Comment & { file: string })[] = [];
for (let i = 0; i + 1 < changed.length; i += 2) {
  const [status, file] = [changed[i], changed[i + 1]];
  if (!CODE_FILE.test(file)) continue;
  if (status !== "A") before.push(...findComments(file, git("show", `${base}:${file}`)).map(({ text }) => text));
  if (status !== "D") after.push(...findComments(file, git("show", `${head}:${file}`)).map((c) => ({ ...c, file })));
}

const added = after.filter(({ text }) => {
  const known = before.indexOf(text);
  if (known >= 0) before.splice(known, 1);
  return known < 0;
});

if (added.length) {
  for (const { file, line, text } of added) console.error(`${file}:${line}: ${text.split("\n")[0]}`);
  console.error(
    `\nThis change adds ${added.length} code comment(s), and a change here must add none. Delete them and commit.` +
      "\nIf a reason matters, put it in the pull request description. Do not push with --no-verify.",
  );
  process.exit(1);
}
console.log("No new code comments");
