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
  text: [p.conference, p.role, p.study?.award ?? p.status].join(' · '),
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
  resources.push(['Supporting records', link + '#recognition']);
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
        links: [
          ['CV', profile.resumeUrl],
          studying
            ? ['Course certificates', path + '#certificates']
            : ['Internship records', path + '#recognition'],
        ],
      },
    ];
  }
  if (section === 'publications') {
    const p = papers.find((x) => x.slug === slug)!;
    const study = p.study;
    if (!study) {
      return [
        {
          category: 'Research paper',
          path,
          title: p.conference,
          subtitle: p.status,
          blocks: [
            {
              heading: 'Double-blind review',
              text: 'The manuscript and supporting materials are withheld during review.',
            },
          ],
        },
      ];
    }
    return [
      {
        category: 'Research paper',
        path,
        title: p.title,
        subtitle: [p.conference, p.role, p.status].join(' · '),
        blocks: [
          { heading: 'Authors', text: new Intl.ListFormat('en-GB').format(p.authors) },
          { heading: study.award ?? 'Presentation', text: p.location, url: path + '#recognition' },
          { heading: 'Question', text: study.question },
          { heading: 'Approach', text: study.approach },
          { heading: 'Experiment', text: study.experiment },
          { heading: 'Results', text: study.result },
          { heading: 'Limitations', text: study.limitation },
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
        subtitle: editions.map((e) => e.year.replace(' - ', ' – ')).join(' · '),
        blocks: [
          ...editions.map((e) => ({
            heading: e.event + ' · ' + e.award,
            text: e.description,
            url: 'slug' in e ? award.link + '/' + e.slug : path + '#certificates',
          })),
          ...(award.proposal ?? []),
          ...related.map((p) => ({
            heading: p.title,
            text: briefs[p.slug as keyof typeof briefs].evidence,
            url: p.link,
          })),
        ],
        links: related.map((p) => [p.title, p.link + '#recognition']),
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
        links: [
          ...(v.certificate ? [['Certificate', path + '#certificate']] : []),
          ...v.related.map((r) => [r.title, r.href]),
        ],
      },
    ];
  }
  throw new Error('Missing print summary for ' + path);
}
