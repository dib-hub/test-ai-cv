import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  findSkills,
  uniqueSkillNames,
  TECH_SKILLS,
  SOFT_SKILLS,
  ROLE_KEYWORDS,
} from '../lib/skills.js';

// Just the canonical names found in `text`, in order.
const names = (text) => findSkills(text).map((match) => match.name);

describe('the skill dictionary', () => {
  it('gives every technical skill a name and a list of aliases', () => {
    assert.ok(TECH_SKILLS.length >= 50);
    for (const skill of TECH_SKILLS) {
      assert.equal(typeof skill.name, 'string');
      assert.ok(Array.isArray(skill.aliases), `${skill.name} has aliases`);
    }
  });

  it('lists soft skills such as leadership separately', () => {
    assert.ok(SOFT_SKILLS.map((s) => s.toLowerCase()).includes('leadership'));
  });

  it('has a keyword list for each of the six target roles', () => {
    for (const role of ['frontend', 'backend', 'fullstack', 'mobile', 'data', 'devops']) {
      assert.ok(Array.isArray(ROLE_KEYWORDS[role]), `${role} has keywords`);
      assert.ok(ROLE_KEYWORDS[role].length >= 5, `${role} has at least 5 keywords`);
    }
  });

  it('only uses real dictionary names as role keywords', () => {
    const known = new Set(TECH_SKILLS.map((skill) => skill.name));
    for (const [role, keywords] of Object.entries(ROLE_KEYWORDS)) {
      for (const keyword of keywords) {
        assert.ok(known.has(keyword), `${role} keyword "${keyword}" is in TECH_SKILLS`);
      }
    }
  });
});

describe('findSkills', () => {
  it('finds a skill whatever its letter case', () => {
    assert.deepEqual(names('built with REACT and python'), ['React', 'Python']);
  });

  it('maps the alias "reactjs" to React', () => {
    assert.deepEqual(names('Frontend in reactjs'), ['React']);
  });

  it('maps the alias "node" to Node.js', () => {
    assert.deepEqual(names('APIs written in node'), ['Node.js']);
  });

  it('returns offsets that slice back to the matched text', () => {
    const text = 'I use ReactJS, Node and C++ daily.';
    const matches = findSkills(text);
    assert.deepEqual(
      matches.map((m) => text.slice(m.start, m.end)),
      ['ReactJS', 'Node', 'C++'],
    );
  });

  it('does not find Java inside JavaScript', () => {
    assert.deepEqual(names('Strong JavaScript skills'), ['JavaScript']);
  });

  it('still finds Java when it is written on its own', () => {
    assert.deepEqual(names('Java and JavaScript'), ['Java', 'JavaScript']);
  });

  it('matches C++ even though + is a regex symbol', () => {
    assert.deepEqual(names('Wrote a game in C++.'), ['C++']);
  });

  it('matches C# even though # is not a word character', () => {
    assert.deepEqual(names('Desktop tools in C#, mostly.'), ['C#']);
  });

  it('matches .NET even though it starts with a dot', () => {
    assert.deepEqual(names('Services on .NET'), ['.NET']);
  });

  it('matches Node.js as one skill', () => {
    assert.deepEqual(names('Backend: Node.js.'), ['Node.js']);
  });

  it('prefers React Native over React when both start at the same place', () => {
    assert.deepEqual(names('Mobile app in React Native'), ['React Native']);
  });

  it('does not match a skill hidden inside another word', () => {
    assert.deepEqual(names('A reactive, javascripty gitlike approach'), []);
  });

  it('returns nothing for empty text', () => {
    assert.deepEqual(findSkills(''), []);
  });
});

describe('findSkills with { anyCase: true }', () => {
  it('does not count "express ideas" as a skill in normal mode', () => {
    assert.deepEqual(names('Able to express ideas clearly'), []);
  });

  it('finds lower-case "express" when anyCase is on', () => {
    const found = findSkills('Able to express ideas clearly', { anyCase: true });
    assert.deepEqual(
      found.map((m) => m.name),
      ['Express'],
    );
  });

  it('finds lower-case "flask" and "golang" when anyCase is on', () => {
    const found = findSkills('An API in flask and golang', { anyCase: true });
    assert.deepEqual(
      found.map((m) => m.name),
      ['Flask', 'Go'],
    );
  });
});

describe('uniqueSkillNames', () => {
  it('returns each canonical name once, even when aliases repeat', () => {
    const result = uniqueSkillNames('React, ReactJS, react.js and React again');
    assert.deepEqual(result, ['React']);
  });
});
