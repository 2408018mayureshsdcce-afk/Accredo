// NAAC Criteria 3–10 (Key Indicators, Metrics and Sub-Metrics such as 3.2.1(a)).
// Source: IQAC module seed. Applied idempotently by seedIqac.js; existing rows are never modified.
module.exports = [
      {
        criterionNumber: 3,
        title: 'Research, Innovations and Extension',
        weightage: 250,
        description: 'Resource mobilization for research, innovation ecosystem, publications and community extension.',
        kis: [
          {
            indicatorNumber: '3.2',
            title: 'Innovation Ecosystem & Research Promotion',
            weightage: 60,
            metrics: [
              {
                metricNumber: '3.2.1',
                name: 'Institution has created an ecosystem for innovations including Incubation centre and initiatives for creation and transfer of knowledge',
                type: 'Qualitative (QlM)',
                weightage: 30,
                submetrics: [
                  { metricNumber: '3.2.1(a)', name: 'Establishment and functional metrics of Innovation & Incubation Cells', type: 'Quantitative (QnM)', weightage: 15 },
                  { metricNumber: '3.2.1(b)', name: 'Workshops, Seminars & IPR Awareness Programs conducted', type: 'Quantitative (QnM)', weightage: 15 }
                ]
              },
              { metricNumber: '3.2.2', name: 'Number of workshops/seminars conducted on Research Methodology, IPR and entrepreneurship', type: 'Quantitative (QnM)', weightage: 30 }
            ]
          },
          {
            indicatorNumber: '3.3',
            title: 'Research Publications and Awards',
            weightage: 100,
            metrics: [
              { metricNumber: '3.3.1', name: 'Number of research papers published per teacher in the Journals notified on UGC CARE list', type: 'Quantitative (QnM)', weightage: 50 },
              { metricNumber: '3.3.2', name: 'Number of books and chapters in edited volumes/books published and papers in national/international conference proceedings', type: 'Quantitative (QnM)', weightage: 50 }
            ]
          },
          {
            indicatorNumber: '3.4',
            title: 'Extension Activities',
            weightage: 50,
            metrics: [
              { metricNumber: '3.4.1', name: 'Extension activities carried out in the neighborhood community', type: 'Qualitative (QlM)', weightage: 25 },
              { metricNumber: '3.4.2', name: 'Awards and recognitions received for extension activities from government / recognized bodies', type: 'Quantitative (QnM)', weightage: 25 }
            ]
          }
        ]
      },
      {
        criterionNumber: 4,
        title: 'Infrastructure and Learning Resources',
        weightage: 100,
        description: 'Physical facilities, library, IT infrastructure and campus maintenance.',
        kis: [
          {
            indicatorNumber: '4.1',
            title: 'Physical Facilities',
            weightage: 30,
            metrics: [
              { metricNumber: '4.1.1', name: 'Adequacy of infrastructure for teaching-learning, laboratories, computing and smart classrooms', type: 'Qualitative (QlM)', weightage: 15 },
              { metricNumber: '4.1.2', name: 'Percentage of expenditure for infrastructure augmentation', type: 'Quantitative (QnM)', weightage: 15 }
            ]
          },
          {
            indicatorNumber: '4.3',
            title: 'IT Infrastructure',
            weightage: 30,
            metrics: [
              { metricNumber: '4.3.1', name: 'Institution frequently updates its IT facilities including Wi-Fi', type: 'Qualitative (QlM)', weightage: 15 },
              { metricNumber: '4.3.2', name: 'Student-to-computer ratio and campus bandwidth capacity', type: 'Quantitative (QnM)', weightage: 15 }
            ]
          }
        ]
      },
      {
        criterionNumber: 5,
        title: 'Student Support and Progression',
        weightage: 100,
        description: 'Student scholarships, capability enhancement, placement, competitive examinations and alumni.',
        kis: [
          {
            indicatorNumber: '5.1',
            title: 'Student Support',
            weightage: 40,
            metrics: [
              { metricNumber: '5.1.1', name: 'Percentage of students benefited by scholarships and freeships provided by Government and Institution', type: 'Quantitative (QnM)', weightage: 20 },
              { metricNumber: '5.1.2', name: 'Capacity building and skills enhancement initiatives', type: 'Quantitative (QnM)', weightage: 20 }
            ]
          },
          {
            indicatorNumber: '5.2',
            title: 'Student Progression',
            weightage: 40,
            metrics: [
              { metricNumber: '5.2.1', name: 'Percentage of placement of outgoing students and progression to higher education', type: 'Quantitative (QnM)', weightage: 20 },
              { metricNumber: '5.2.2', name: 'Percentage of students qualifying in state/national/international examinations (e.g. GATE, NET, GRE)', type: 'Quantitative (QnM)', weightage: 20 }
            ]
          }
        ]
      },
      {
        criterionNumber: 6,
        title: 'Governance, Leadership and Management',
        weightage: 100,
        description: 'Institutional vision, strategy deployment, faculty empowerment, financial management and IQAC.',
        kis: [
          {
            indicatorNumber: '6.1',
            title: 'Institutional Vision and Leadership',
            weightage: 20,
            metrics: [
              { metricNumber: '6.1.1', name: 'Governance of the institution is reflective of and in tune with the vision and mission', type: 'Qualitative (QlM)', weightage: 10 },
              { metricNumber: '6.1.2', name: 'Decentralization and participative management in academic/administrative units', type: 'Qualitative (QlM)', weightage: 10 }
            ]
          },
          {
            indicatorNumber: '6.5',
            title: 'Internal Quality Assurance System (IQAC)',
            weightage: 40,
            metrics: [
              { metricNumber: '6.5.1', name: 'Internal Quality Assurance Cell (IQAC) has contributed significantly for institutionalizing quality initiatives', type: 'Qualitative (QlM)', weightage: 20 },
              { metricNumber: '6.5.2', name: 'Quality assurance initiatives of the institution including conferences, reviews and green audits', type: 'Quantitative (QnM)', weightage: 20 }
            ]
          }
        ]
      },
      {
        criterionNumber: 7,
        title: 'Institutional Values and Best Practices',
        weightage: 100,
        description: 'Gender equity, environmental sustainability, code of conduct and institutional distinctiveness.',
        kis: [
          {
            indicatorNumber: '7.1',
            title: 'Institutional Values and Social Responsibilities',
            weightage: 50,
            metrics: [
              { metricNumber: '7.1.1', name: 'Measures initiated by the Institution for promotion of gender equity and safety', type: 'Qualitative (QlM)', weightage: 25 },
              { metricNumber: '7.1.2', name: 'Facilities for alternate sources of energy and energy conservation measures', type: 'Quantitative (QnM)', weightage: 25 }
            ]
          },
          {
            indicatorNumber: '7.2',
            title: 'Best Practices',
            weightage: 30,
            metrics: [
              { metricNumber: '7.2.1', name: 'Two best practices successfully implemented as per NAAC format', type: 'Qualitative (QlM)', weightage: 30 }
            ]
          }
        ]
      },
      {
        criterionNumber: 8,
        title: 'Departmental Academic Quality Standards',
        weightage: 50,
        description: 'Program outcomes, curriculum delivery and continuous internal assessment.',
        kis: [
          {
            indicatorNumber: '8.1',
            title: 'Program Outcome Attainment & Review',
            weightage: 50,
            metrics: [
              { metricNumber: '8.1.1', name: 'Systematic evaluation of CO-PO attainment through direct and indirect assessments', type: 'Qualitative (QlM)', weightage: 25 },
              { metricNumber: '8.1.2', name: 'Remedial teaching, student mentoring and peer tutoring mechanisms', type: 'Quantitative (QnM)', weightage: 25 }
            ]
          }
        ]
      },
      {
        criterionNumber: 9,
        title: 'Strategic Plan Deployment & Outcome Assessment',
        weightage: 50,
        description: 'Deployment of long-term institutional development plans and stakeholder engagement.',
        kis: [
          {
            indicatorNumber: '9.1',
            title: 'Strategic Plan Execution',
            weightage: 50,
            metrics: [
              { metricNumber: '9.1.1', name: 'Institutional strategic plan is effectively deployed with monitoring mechanisms', type: 'Qualitative (QlM)', weightage: 25 },
              { metricNumber: '9.1.2', name: 'Annual departmental targets and achievement milestones', type: 'Quantitative (QnM)', weightage: 25 }
            ]
          }
        ]
      },
      {
        criterionNumber: 10,
        title: 'Institutional Distinctiveness & Sustainable Innovations',
        weightage: 50,
        description: 'Distinctive priority areas, green campus operations and societal contribution.',
        kis: [
          {
            indicatorNumber: '10.1',
            title: 'Distinctiveness & Innovation Heritage',
            weightage: 50,
            metrics: [
              { metricNumber: '10.1.1', name: 'Portray performance of the Institution in one area distinctive to its priority and thrust', type: 'Qualitative (QlM)', weightage: 30 },
              { metricNumber: '10.1.2', name: 'Clean and green campus initiatives, carbon neutrality audits and awards', type: 'Quantitative (QnM)', weightage: 20 }
            ]
          }
        ]
      }
];
