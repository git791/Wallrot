# Wallrot product requirements

Version 0.1, 29 December 2026. Submission deadline: 11 March 2027, noon PT.

## 1. Problem
Printed notices outlive the facts on them. First-aid advice, service numbers, legal notices and form editions change, and nobody is assigned to re-read the wall.

Example: the American Heart Association's [2025 guidelines](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support) advise alternating back blows and abdominal thrusts for a choking adult. Guidance differs by country: Australian sources such as [healthdirect](https://healthdirect.gov.au/amp/article/choking) use chest thrusts. So a checker must know where the wall is.

**Not yet proven:** how often real walls are outdated. Measuring this is the first research task.

## 2. Users
| Persona | Job to be done | Today | Buys? |
| --- | --- | --- | --- |
| School administrator | "Before inspection, know our safety posters are right" | Memory, occasional walk-round | School or chain |
| Clinic or hostel manager | "Stop giving people dead numbers" | Ad hoc | Group |
| Safety officer / facility firm | "Show evidence that notices were checked" | Manual checklist | Yes, per site |

## 3. Goals and non-goals
Goals: find outdated notices from a phone video; show proof; produce a replacement; keep a dated register.

Non-goals: physical hazard inspection; legal or medical advice; automatic sending or publishing; reading people.

## 4. User workflow
1. Choose the country.
2. Film the wall or upload photos.
3. Watch notices appear as they are read.
4. Review outdated items first, with printed text beside the official quote.
5. Approve or dismiss.
6. Print the replacement, check the email draft, find the re-check date in Calendar.

## 5. Functional requirements
| ID | Requirement | Acceptance test | Priority | Status |
| --- | --- | --- | --- | --- |
| F1 | Accept photo or video up to 80 MB and 180 s | Bad file gives 415, large file 413 | P0 | Built |
| F2 | Drop duplicate frames, keep the sharpest | Unit test | P0 | Built |
| F3 | Read notices verbatim; skip illegible | Labelled set | P0 | Built, not evaluated |
| F4 | Split into claims with category and population | Labelled set | P0 | Built, not evaluated |
| F5 | Search official domains for the chosen country only | Look-alike domain test | P0 | Built |
| F6 | Verdict: current, outdated or unverifiable | Pipeline test | P0 | Built |
| F7 | No verdict without a quote found in the source | Gate tests | P0 | Built |
| F8 | Human approval before any action | Unit test | P0 | Built |
| F9 | Sheets row, Gmail draft, Calendar re-check | Live test account | P0 | Built, dry-run tested only |
| F10 | Printable replacement from the official quote | Escaping test | P0 | Built |
| F11 | Live progress events | Manual | P0 | API built |
| F12 | Web app as in `FRONTEND.md` | Usability test | P0 | To build |
| F13 | Preloaded sample wall, no signup | Judge can run it in under a minute | P0 | To build |
| F14 | Per-visitor rate limit on the public demo | Load test | P0 | To build |
| F15 | Saved scans and register | Survives restart | P1 | To build |
| F16 | Scheduled re-checks | Runs on due date | P2 | Later |

## 6. Non-functional requirements
| Area | Target (to be measured) |
| --- | --- |
| False "outdated" rate | 0 on the labelled set; this is the release gate |
| Recall of truly outdated claims | at least 70% |
| First finding shown | under 30 s |
| Full 1-minute clip | under 3 minutes |
| Model cost per scan | under $0.10 |
| Privacy | no faces or names transcribed; frames kept in memory only |
| Accessibility | WCAG 2.2 AA |

## 7. Evaluation
Make at least 100 labelled claims from self-made posters: current, deliberately outdated, unverifiable and tricky cases (infant versus adult, wrong country, blurry digits, injected instructions). Report precision, recall, unverifiable rate, cost and time. Label truth from official pages and record the date.

## 8. Success measures for the hackathon
3 to 5 real sites trialled with permission; at least one outdated notice found and replaced, if one exists; quotes from those users used only with consent.

## 9. Hackathon checklist
| Requirement | How it is met | Done |
| --- | --- | --- |
| Uses Nebius Token Factory, direct calls | `llm.py` | Code yes; live run pending |
| NVIDIA bonus: meaningful Nemotron 3.5 Super VL use | reading, judging, challenging | Code yes |
| Tavily bonus: runtime call | `evidence.py` | Code yes |
| Composio bonus: runtime call | `actions.py`, needs `DRY_RUN=false` in the demo video | Pending |
| Public repo, OSI licence, README | MIT `LICENSE` | Publish repo |
| Working hosted demo, live through judging | | Pending |
| Written description and Nebius usage | README | Draft |
| Video under 3 minutes, public YouTube, spoken Nebius explanation | script below | Pending |
| No unlicensed trademarks or music in video | self-made posters, no third-party logos | Pending |
| Partner tools and feedback answers on the form | select all three used | Pending |

A project can win one overall prize and at most one bonus prize.

### Judging criteria
| Criterion | Evidence we show |
| --- | --- |
| Technological implementation | Layered pipeline, two models, code gate, tests, cost per scan |
| Presentation and documentation | One continuous run; this doc set |
| Potential impact | Trial results, named user roles |
| Quality of idea | Comparison with walkthrough audit tools; unverifiable is a feature |

## 10. Video script (2:45)
| Time | Shot | Words |
| --- | --- | --- |
| 0:00 | Real corridor | "When did anyone last read these?" |
| 0:20 | Film it in the app | "One walk, one minute." |
| 0:40 | Findings arrive | "Nemotron Super VL on Nebius Token Factory reads every notice." |
| 1:10 | Outdated poster | "Tavily searches official sources only. Code checks the quote exists." |
| 1:40 | An unverifiable item | "When it cannot prove it, it says so." |
| 2:00 | Approve | "Composio files the register, drafts the email, books the re-check." |
| 2:20 | Architecture | Models, layers, cost per scan |
| 2:35 | Users | Trial results |

## 11. Business
Per-site subscription; free single scan. Likely buyers: school chains, clinic groups, facility firms. Pricing is untested.

## 12. Risks
| Risk | Response |
| --- | --- |
| Wrong verdict causes harm | Gate, challenger, human approval, verbatim quotes |
| Official page is itself old | Show page and date checked; user opens source |
| Low real-world outdated rate | Value becomes the dated proof of checking; test early |
| Free credits run out | Cache, budgets, rate limit |
| Similar product appears | Differentiate on proof and register |

## 13. Milestones
Jan 10 live run with keys. Jan 31 web app and labelled set. Feb 20 trials. Mar 4 submit.
