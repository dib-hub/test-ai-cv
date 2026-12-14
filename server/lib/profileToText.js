// Turns a saved profile into a plain-text CV.
// We match keywords against this text, highlight it in the UI and send it to the AI.

// Joins the non-empty parts with a separator, e.g. join(['a', '', 'b'], ' | ') → 'a | b'.
function join(parts, separator) {
  return parts
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(separator);
}

function dates(item) {
  return join([item.startDate, item.endDate], ' - ');
}

function section(heading, lines) {
  const content = lines.filter(Boolean);
  return content.length ? [heading.toUpperCase(), ...content].join('\n') : '';
}

export function profileToText(profile = {}) {
  const contact = profile.contact ?? {};

  const header = [
    profile.name?.trim(),
    join(
      [
        contact.email,
        contact.phone,
        contact.location,
        contact.linkedin,
        contact.github,
        contact.website,
      ],
      ' | ',
    ),
  ];

  const skills = section('Skills', [join(profile.skills ?? [], ', ')]);

  const experience = section(
    'Experience',
    (profile.experience ?? []).map((job) =>
      [
        join([join([job.title, job.company], ', '), job.location, dates(job)], ' | '),
        ...(job.bullets ?? [])
          .filter((bullet) => bullet?.trim())
          .map((bullet) => `- ${bullet.trim()}`),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  );

  const projects = section(
    'Projects',
    (profile.projects ?? []).map((project) =>
      [
        project.name?.trim(),
        project.description?.trim(),
        project.tech?.length ? `Tech: ${join(project.tech, ', ')}` : '',
        project.link?.trim(),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  );

  const education = section(
    'Education',
    (profile.education ?? []).map((school) =>
      join(
        [join([school.degree, school.field], ' '), school.institution, dates(school), school.grade],
        ' | ',
      ),
    ),
  );

  // A blank line between blocks, like a real CV.
  return [join(header, '\n'), skills, experience, projects, education].filter(Boolean).join('\n\n');
}
