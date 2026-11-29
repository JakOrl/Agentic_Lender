# Sprint 3 Retrospective (Combined)

Sprint 3 ran from Mon 16 Nov to Sun 29 Nov 2026, with the feature stop on Wed 25 Nov.

**Subsystems:** AL-Web, AL-Mobile and AL-Core
(this retrospective is from the 3 owners and combines their answers to questions)

## Personal Questions

### 1. How successful was I when it came to implementing my user stories?

Mostly successful. All planned stories were delivered with no major issues, though some complications appeared towards the end of the sprint, so there is still room for improvement.

### 2. How was my communication with the other team members?

Good overall. We messaged frequently and met in person several times a week, even with part of the team missing for valid, MTU-approved reasons. The one gap was technical communication: it relied too much on reading each other's long pull request descriptions rather than talking things through.

### 3. What technical difficulties did I face during the Sprint?

Integration and testing. Individual subsystems went well, but interpreting teammates' code was hard as the codebase became more tangled over time, and running tests was a struggle. On mobile, Android Studio grabbed the port after Core was shut down, which was fixed by closing and reopening everything. Others hit few or no technical difficulties.

### 4. What other external factors (non-technical) got in the way of productivity?

Burnout, feeling overwhelmed, personal issues and the stress of running many projects and modules at once all cut into productivity, mainly in this sprint.

### 5. What do I wish I had done differently?

Spend more time on the fundamentals of the languages and technologies used, and research the mortgage lending and underwriting process properly up front. Better code organisation along the way would also have helped.

### 6. Apart from the final code and report, what do I feel I have to do before the final submission?

Beyond the code and report, prepare for the presentation and confirm with the team that the full end-to-end run works as it should, while still finding time to rest. Overall we are proud of what has been built.

### 7. How would I describe the learning curve required to work on this Sprint?

Challenging but manageable. It was not the hardest sprint technically, as earlier sprints had prepared us and made us more patient when testing, but mental fatigue made it just as hard. The learning load grew as the work went on, since earlier mistakes had to be fixed and the more we learned the more we realised we did not know.

### 8. What skills did I acquire during this Sprint?

Solid working skills across the languages used (including Jetpack Compose and Retrofit on mobile), blockchain and ledger logic including how minting works, unit testing, and fixing setup issues such as Gradle errors and ports left in use. We also learned the development process itself, how to write use cases and test cases properly, organising workflows across a large, mostly remote team, and began forming our own standards for applications.

### 9. What skills do I feel I still need to develop for future projects?

Code formatting and organisation, documentation writing, background research and time planning (so docs and README do not pile up at the end). Testing together as a team, since the broker reply can only be checked on one PC, and proper automated UI tests beyond unit tests and manual checks. Relying less on AI for bug fixing and spec interpretation.

### 10. Are there things that I personally wish other team members do/improve before the final submission?

Mostly satisfied with the rest of the project. The one wish is more concise documentation between team members.

## Group Questions

### 1. Would the team be prepared/satisfied to present the product as it currently stands?

Likely yes. Once the remaining bugs are fixed, we feel the project is impressive and ready; what remains is preparing the presentation.

### 2. What were the advantages of using AI during development in this Sprint?

AI made many tasks much quicker, especially Kotlin and Compose code, explaining build errors, and producing docs, test cases and wireframes. The project was set up on the expectation that AI would be used, and without it the project would have been near impossible given its complexity, especially as we only learned Agile this semester and much of the Agile work happens at the start when we hardly knew what it was.

### 3. What were the dis-advantages of using AI in this Sprint?

The more AI is used, the harder the code is to understand, even code we partly wrote ourselves, which led to over-reliance (for example waiting for usage limits to reset instead of continuing alone). AI also got things wrong, such as introducing bugs it was unaware of or claiming checks had been done that had not, so code only became production-ready after another pass and manually pointing out problems. With AI speeding up coding, the volume of documentation (user stories, wireframes, pull request descriptions, use cases, retrospectives) grew in importance and had to be redone when plans changed, which made development less dynamic and took time away from the product.

### 4. Were there notable disagreements between team members?

No notable disagreements this sprint. There were no design disagreements and everything ran smoothly.

### 5. Are there any issues (technical or otherwise) that require the attention of every team member?

Yes. The app and the web portal only talk to each other when run on the same PC, as there is no shared cloud database yet, so the broker reply test (TC-MOB-34) depends on the full run on one machine. Getting the full demo working is the priority. Payments also still need to be raised with the supervisor.
