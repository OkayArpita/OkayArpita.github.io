import profile from '../data/profile.json';
import projects from '../data/projects.json';
import briefs from '../data/project-briefs.json';
import career from '../data/career.json';
import achievements from '../data/achievements.json';
import service from '../data/volunteering.json';
import leadership from '../data/leadership.json';
import patent from '../data/patent.json';
import { papers, researchText } from './research';

type Block = { heading: string; text: string; url?: string };
export type Sheet = {
  category: string;
  title: string;
  subtitle: string;
  path: string;
  blocks: Block[];
  photo?: { src: string; caption: string };
  links?: string[][];
};

const education =
  'B.Tech in Electronics and Communication Engineering · KIET, AKTU · Expected ' + profile.graduation;
const application =
  'Indian patent application ' + patent.number + ' ' + patent.kind + ' · Published ' + patent.published;
const paperBlocks = papers.map((p) => ({
  heading: p.shortTitle,
  text: [p.conference, p.role, p.status].join(' · '),
  url: '/publications/' + p.slug,
}));
const projectBlock = (p: (typeof projects)[number]): Block => ({
  heading: p.title,
  text: researchText(p.description),
  url: p.link,
});

export function projectSheet(project: (typeof projects)[number]): Sheet {
  const { slug, title, link, role, dates, tech, links } = project;
  const brief = briefs[slug as keyof typeof briefs];
  const resources = [['Demonstration', link + '#hardware-run'], ...links];
  if ('record' in brief) resources.push(['Supporting record', '/records/' + brief.record + '.pdf']);
  const blocks: Block[] = [
    { heading: 'Objective', text: brief.objective },
    { heading: 'My contribution', text: brief.contribution },
    { heading: 'System design', text: brief.architecture },
    { heading: 'Results and limits', text: brief.evidence },
    { heading: 'Methods and tools', text: tech.join(' · ') },
  ];
  const paper = papers.find((p) => p.project?.url === link);
  if (paper) {
    blocks.push({
      heading: paper.shortTitle,
      text: [paper.conference, paper.role, paper.status].join(' · '),
      url: '/publications/' + paper.slug,
    });
    if (paper.preprint) resources.push(['Preprint', paper.preprint.url]);
  }
  if (link === patent.project)
    blocks.push({ heading: 'Intellectual property', text: application, url: '/#patent' });
  return {
    path: link,
    category: 'Engineering project',
    title,
    subtitle: [role, dates, links[0][0]].join(' · '),
    photo: { src: '/' + slug + '-poster.jpg', caption: brief.caption },
    blocks,
    links: resources,
  };
}

function resume(): Sheet[] {
  return [
    {
      category: 'Résumé · 1 of 2',
      path: '/resume',
      title: profile.name,
      subtitle: profile.focus,
      blocks: [
        { heading: 'Education', text: education, url: '/career/aktu' },
        ...career
          .filter((c) => c.slug !== 'aktu')
          .map((c) => ({
            heading: c.company,
            text: c.role + ' · ' + c.period + '. ' + researchText(c.description),
            url: c.link,
          })),
        ...papers.map((p, i) => ({ ...paperBlocks[i], heading: p.title })),
      ],
    },
    {
      category: 'Résumé · 2 of 2',
      path: '/resume',
      title: 'Engineering & leadership',
      subtitle: profile.focus,
      blocks: [
        ...projects
          .filter((p) =>
            ['balancing-bot', 'maze-solver', 'line-follower', 'posture-belt'].includes(p.slug),
          )
          .map(projectBlock),
        { heading: patent.title, text: application, url: '/#patent' },
        ...leadership.map((l) => ({
          heading: l.organization,
          text: l.role + ' · ' + l.date + '. ' + l.highlights[0],
          url: '/#leadership',
        })),
        {
          heading: 'Design and programming',
          text: 'Autodesk Fusion · SolidWorks · OpenSCAD · KiCad · C/C++ · Python · MATLAB · Verilog · STM32 · ESP32 · FPGA',
          url: '/#tech',
        },
      ],
    },
  ];
}

export function sheetsFor(pathname: string): Sheet[] {
  const path = pathname.replace(/\/$/, '');
  if (!path)
    return [
      {
        category: 'Selected portfolio',
        path: '/',
        title: profile.name,
        subtitle: profile.focus,
        blocks: [
          {
            heading: 'Soft and assistive robotics',
            text: 'I design mechanisms, integrate electronics and test robotic hands and medical devices. My work spans parametric CAD, tendon actuation, PCB design and embedded control.',
          },
          ...projects.slice(0, 3).map((p) => ({
            ...projectBlock(p),
            heading: p.title + ' · ' + p.links[0][0],
            ...(p.slug === 'oph'
              ? {
                  text: 'I co-designed the compliant joints and tendon paths, integrated offline voice control and tested the grasp. In one trial the fingers supported a 9 kg backpack by its handle.',
                }
              : {}),
          })),
          ...paperBlocks,
          { heading: 'Posture Pro Belt', text: application, url: '/#patent' },
          { heading: 'Education', text: education, url: '/career/aktu' },
        ],
        links: [
          ['CV', profile.resumeUrl],
          ['GitHub', profile.socials.find((s) => s.name === 'GitHub')!.url],
        ],
      },
    ];
  if (path === '/resume') return resume();
  const [, section, slug, edition] = path.split('/');
  const project = projects.find((p) => p.link === path);
  if (project) return [projectSheet(project)];
  const job = career.find((c) => c.link === path);
  if (job) {
    const studying = slug === 'aktu';
    return [
      {
        category: studying ? 'Education' : 'Research experience',
        path,
        title: job.company,
        subtitle: studying ? education : job.role + ' · ' + job.period,
        blocks: [
          { heading: studying ? 'Coursework' : 'Research focus', text: researchText(job.description) },
          ...(studying
            ? leadership.map((l) => ({ heading: l.organization, text: l.highlights.join(' ') }))
            : projects
                .filter((p) => p.links.some(([, href]) => href === path))
                .map((p) => ({
                  heading: p.title,
                  text: briefs[p.slug as keyof typeof briefs].contribution,
                  url: p.link,
                }))),
          { heading: 'Technical focus', text: job.skills.join(' · ') },
          ...(slug === 'epfl'
            ? [
                {
                  heading: 'Research collaboration',
                  text: 'I built the hardware during the remote internship from 23 March to 23 July 2026. I then completed experiments and co-wrote the manuscript.',
                },
                ...paperBlocks.filter((p) => p.url.endsWith('/accessible-prosthetics')),
              ]
            : []),
        ],
        links:
          slug === 'htic'
            ? [['Internship record', '/records/iit-madras.pdf']]
            : [['CV', profile.resumeUrl]],
      },
    ];
  }
  if (section === 'publications') {
    const p = papers.find((x) => x.slug === slug)!;
    return [
      {
        category: 'Research paper',
        path,
        title: p.title,
        subtitle: [p.conference, p.role, p.status].join(' · '),
        blocks: [
          { heading: 'Authors', text: p.authors.map((a) => a.text).join('') },
          { heading: 'Question', text: p.question },
          { heading: 'Approach', text: p.approach },
          { heading: 'Experiment', text: p.experiment },
          'result' in p
            ? { heading: 'Results', text: p.result }
            : { heading: 'My contribution', text: p.contribution },
        ],
        links: [
          ...(p.preprint
            ? [
                ['Preprint', p.preprint.url],
                ['PDF', p.preprint.pdf],
              ]
            : []),
          ...(p.project ? [[p.project.name, p.project.url]] : []),
        ],
      },
    ];
  }
  if (section === 'achievements') {
    const award = achievements.find((a) => a.slug === slug)!;
    const editions = award.editions.filter((e) => !edition || ('slug' in e && e.slug === edition));
    const related = projects.filter((p) =>
      p.links.some(([, href]) => href === path || href.startsWith(path + '/')),
    );
    return [
      {
        category: 'Competition',
        path,
        title: award.event,
        subtitle: editions.map((e) => e.year).join(' · '),
        blocks: [
          ...editions.map((e) => ({
            heading: ('event' in e ? e.event + ' · ' : '') + e.award,
            text: e.description,
          })),
          ...related.map((p) => ({
            heading: p.title,
            text: briefs[p.slug as keyof typeof briefs].evidence,
            url: p.link,
          })),
        ],
        links: related.flatMap((p) => {
          const b = briefs[p.slug as keyof typeof briefs];
          return 'record' in b
            ? [
                [
                  p.title,
                  b.record === 'posture-belt' && edition === 'medha'
                    ? '/records/medha-2024.pdf'
                    : '/records/' + b.record + '.pdf',
                ],
              ]
            : [];
        }),
      },
    ];
  }
  if (section === 'volunteering') {
    const v = service.find((x) => x.id === slug)!;
    return [
      {
        category: 'Volunteering',
        path,
        title: v.title,
        subtitle: v.role + ' · ' + v.location,
        blocks: [
          { heading: 'Programme', text: v.intro },
          ...(v.editions ?? []).map((e) => ({ heading: e.title, text: e.detail })),
        ],
        links: v.related.map((r) => [r.title, r.href]),
      },
    ];
  }
  throw new Error('Missing print summary for ' + path);
}
