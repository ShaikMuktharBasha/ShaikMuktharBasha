import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

if (!process.env.GITHUB_TOKEN) {
  console.log('GITHUB_TOKEN is unset. Keeping the saved snapshot, if any.');
  process.exit(0);
}
const { username } = JSON.parse(await readFile(new URL('./config.json', import.meta.url)));
async function query(document, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: document, variables }),
    signal: AbortSignal.timeout(60000)
  });
  if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors.map(e => e.message).join('\n'));
  return data;
}
const end = new Date();
const start = new Date(end);
start.setUTCDate(start.getUTCDate() - 364);
start.setUTCHours(0, 0, 0, 0);
const { user } = await query(`query($login:String!, $from:DateTime!, $to:DateTime!) {
  user(login:$login) { followers { totalCount }
    contributionsCollection(from:$from,to:$to) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
    }
  }
}`, { login: username, from: start, to: end });
if (!user) throw new Error('Unknown GitHub user: ' + username);
const contributions = user.contributionsCollection;
const calendar = contributions.contributionCalendar;
const data = {
  username, asOf: end.toISOString().slice(0,10), followers: user.followers.totalCount,
  commits: contributions.totalCommitContributions, prs: contributions.totalPullRequestContributions,
  issues: contributions.totalIssueContributions, total: calendar.totalContributions,
  days: calendar.weeks.flatMap(w => w.contributionDays).filter(d => d.date >= start.toISOString().slice(0,10) && d.date <= end.toISOString().slice(0,10)),
  stars: 0, repos: 0, languages: {}
};
const fields = 'edges { size node { name } } pageInfo { hasNextPage endCursor }';
function addLanguages(page) {
  for (const { node, size } of page.edges) data.languages[node.name] = (data.languages[node.name] ?? 0) + size;
}
let cursor = null;
do {
  const result = await query(`query($login:String!,$cursor:String) { user(login:$login) {
    repositories(first:50, after:$cursor, ownerAffiliations:[OWNER], privacy:PUBLIC, orderBy:{field:NAME,direction:ASC}) {
      nodes { id stargazerCount languages(first:50) { ${fields} } }
      pageInfo { hasNextPage endCursor }
    }
  }}`, { login: username, cursor });
  const page = result.user.repositories;
  for (const repo of page.nodes) {
    data.repos++;
    data.stars += repo.stargazerCount;
    let languages = repo.languages;
    addLanguages(languages);
    while (languages.pageInfo.hasNextPage) {
      const next = await query(`query($id:ID!, $after:String!) { node(id:$id) { ... on Repository {
        languages(first:50,after:$after) { ${fields} }
      } } }`, { id: repo.id, after: languages.pageInfo.endCursor });
      languages = next.node.languages;
      addLanguages(languages);
    }
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);
const directory = new URL('./data/', import.meta.url);
await mkdir(directory, { recursive: true });
const temp = new URL(randomUUID() + '.tmp', directory);
await writeFile(temp, JSON.stringify(data, null, 2));
await rename(temp, new URL('github.json', directory));
console.log('Saved public activity for ' + username);
