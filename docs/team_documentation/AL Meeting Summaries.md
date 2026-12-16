# Monday 21 September
All four members attended the first meeting at 12 and contributed to planning and description. Luka had to leave around 2pm
1. assessed the project and assigned roles to each member
2. eliminated integration ambiguity (using GitHub)
3. outlined areas of research
4. Mutually agreed upon comment layout
	"=" marks at the start and end before every function/section
5. agreed to have meetings every Monday 1pm

# Monday 28 September (Sprint 0)
Three members attended. Adam was absent.
## Done 
1. AL - ADMIN ->
	1. Reviewed all week 3 deliverables
	2. Compiled Epics
	3. Outlined the running process for each application/service
2. AL - AI ENGINE ->
	1. Contract. Flask service ``/valuate/health``
3. AL - WEB ->
	1. React + Vite app
	2. Wireframes
4. AL - MOBILE -> 
	1. Scaffold + Navigation
5. AL - CORE ->
	1. Firebase DB + emulator
	2. Express Core service/health
	3. Architecture diagram
## To do
1. AL - MOBILE 
	1. Wireframes
2. AL - ADMIN ->
	1. User stories
	2. Tasks
## Presentation
1. Jakub -> Architecture show, GitHub PRs 
2. Adam -> Trello
3. Victor & Luka -> Mock-ups
4. Jakub -> Core/Health & Emulator UI
5. Adam -> /valuate
6. Jakub -> Ledger
## How to run
* Terminal 1 (Firebase)
	* /firebase/
	* firebase emulators: start
* Terminal 2 (Core)
	* /services/core
	* npm install
	* npm run dev
* Terminal 3 (AI-Engine)
	* /services/ai
	* pip install -r requirements.txt, pythonapp.py
* Terminal 4 (AI-Engine)
	* /services/ai
	* npx hardhat run scripts/deploy.js --network localhost
* Terminal 5 (Web)
	* /apps/web
	* npm install
	* npm run dev
* Terminal 6 (Ledger)
	* /blockchain
	* npx hardhat node
* Terminal 7 (Ledger)
	* /blockchain
	* npx hardhat run scripts/deploy.js --network localhost
Mobile App runs in Android Studio
## Photos
![Meeting photo 1](meeting_summary_images/1.png)
![Meeting photo 2](meeting_summary_images/2.png)
![Meeting photo 3](meeting_summary_images/3.png)

# Monday 5 October (Sprint 1)
Three members attended. **Adam was absent**.
## Done
* AL-MOBILE ->
	* Restructured to AL-Android
* AL-WEB ->
	* Updated wireframes
* AL - ADMIN ->
	* Create Sprint 1 Backlog + Delegate Tasks 
## To Do
* AL - ADMIN ->
	* Update Trello for sprint 1 backlog
* AL - WEB ->
	* WEB-01
	* WEB-02
	* WEB-03
	* WEB-04
* AL - AI ENGINE ->
	* AI-01
	* AI-02
	* AI-03
	* AI-04
	* AI-05
	* AI-07
	* AI-08 
* AL - MOBILE -> 
	* MOB-01
	* MOB-02
* AL - CORE ->
	* COR-01
	* COR-02
	* COR-03
	* COR-05
![Meeting photo 4](meeting_summary_images/4.png)
![Meeting photo 5](meeting_summary_images/5.png)

# Monday 12 October (Sprint 1)
All members attended 14:00
Adam had to leave at 15:00
## To Do
* AL - ADMIN ->
	* Conflict resolution
* AL - WEB ->
* AL - AI ENGINE ->
	- Code review
* AL - MOBILE -> 
* AL - CORE ->

# Monday 19 October (Sprint 1)
All members attended 13:00
**Adam was absent.**
## Done
* AL - CORE ->
	* Notable Firebase progression

# Monday 11 November (Sprint 2)
All members attend at 11am
## Done
* AL-MOBILE ->
	* Bug fixes
* AL-WEB ->
	* Visual Changes
	* Link update
* AL - ADMIN ->
	* Trello update
* AL - CORE ->
	* Underwriter approval endpoint
	* AI Decision evaluation/report endpoint
## To Do
* AL - WEB ->
	* Connect both endpoints
* AL - MOBILE -> 
	* Connect evaluation endpoint
* AL - CORE ->
	* Underwriter sign up end-point
