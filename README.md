# 病歷整理工具（離線版）

把原始病歷貼進欄位，工具會**即時**去識別化（姓名、身分證字號、病歷號、電話、Email、地址、出生日期），再依範本整理成固定格式，可一鍵複製或下載 `.txt`。
病歷的所有處理都在本機完成，不會送出電腦，也不會把貼上的內容寫到硬碟。

> ⚠ 規則比對不可能 100% 完整。輸出前請一定要人工檢查右側的對照結果。

---

## 使用方式

1. 在左欄貼上各段原始病歷。右欄會即時顯示去識別化結果，被遮蔽處以黃色標示，滑鼠移上去可以看到原文。
2. 發現有漏掉的地方，**選取那段文字 → 按「遮蔽選取文字」**。這次所有欄位都會遮蔽該字串，關閉程式就清除。
3. 右側「整理後輸出」會依範本排好 → 按「一鍵複製」或「下載 .txt」。
4. 處理方式可在上方切換：`遮蔽（○○○）` 或 `標籤（[姓名]）`。

RT initial note 的輸入區分成兩個分頁（輸出順序不變），在預設視窗大小下都不用上下捲動：「**病歷**」放 Initial presentation、Dx、Plan、PE；「**Exam**」放檢查報告。分頁標籤會顯示 Exam 已貼幾份、還有幾行黃色待確認。⌘1／⌘2（Windows：Ctrl+1／Ctrl+2）切換分頁。

各欄位：
- **Initial presentation**：標題旁填年齡、性別（勾選男／女／其它，勾「其它」才需要填寫，填的字原樣帶入）、共病、病史。Brief History 不需輸入，會自動產生「A 70-year-old male patient with {Dx}, comorbid {共病}, and a history of {病史}」；共病或病史沒填時，那一段連同連接詞省略。
- **Dx**：一行高。標題旁的「部位…」選單先選部位（H&N、Breast、Thorax、UGI、LGI、GU、Gyn、CNS、Heme、Skin/Sarcoma、Metastasis），再選癌別，就會帶入最常見的組織型態（例如 GU → Prostate 帶入 `prostate adenocarcinoma`），並自動打開分期視窗（轉移、漿細胞瘤等無分期的不開）。乳房、肺、腮腺、腎、睪丸、卵巢、肋膜等成對器官會先出現「側別」選單（左 left／右 right／雙側 bilateral），寫在 Dx 最前面；之後換成另一個成對器官時保留側別。已打好分期後換癌別，只會換掉開頭、保留分期。清單可在「設定 → 適應症代碼」修改。
- **共病**：旁邊的 ▾ 可勾選常用共病（HTN、T2DM 等，可在「設定 → 適應症代碼」修改清單），也可以直接打字。
- **分期**：Dx 旁「分期 ▾」依 Dx 判斷癌別（可改選），列出各欄選項與精簡定義供勾選，自動算出期別並寫入 Dx（例如「cT1cN0M0, iPSA 8.2, GS 3+4, stage IIB, favorable intermediate risk group」）。Dx 原有同前綴（c／p／yp…）的 TNM 會被取代（沒改的 T/N/M 保留括號註記），原有的 iPSA、Gleason、stage、risk group 就地更新；前綴不同（例如原本 cTNM、這次 ypTNM）則另外接一段。不屬於目前癌別的 PSA／Gleason 會刪掉；用「部位」選單換成另一種癌別時，舊的分期資訊一併拿掉。
  - 涵蓋：頭頸（鼻咽、口腔、口咽 HPV 相關／p16 陰性、下咽、喉三區、上頜竇、鼻腔篩竇、唾液腺、甲狀腺分化型／髓質／未分化、頭頸皮膚 cSCC／BCC）、黑色素瘤、乳癌、肺（NSCLC、SCLC 加 limited／extensive）、胸腺、肋膜間皮瘤、食道（SCC／腺癌）、胃、肝（TNM 與 BCLC）、膽管三區、胰臟、大腸直腸、肛門、膀胱、腎、睪丸（含 S）、陰莖、攝護腺、子宮頸／子宮內膜（預設 FIGO 2023，可改選 FIGO 2009）／子宮肉瘤／卵巢／外陰／陰道（FIGO）、軟組織肉瘤（軀幹四肢／後腹腔，含 FNCLCC grade）、淋巴瘤（Lugano）、多發性骨髓瘤（R-ISS）、中樞神經腫瘤（WHO grade）。轉移、脊髓壓迫、孤立性漿細胞瘤顯示「無分期」。
  - 版本：有 AJCC Version 9 的用 V9（鼻咽、HPV 相關口咽、肺、胸腺、間皮瘤、唾液腺、肛門；子宮頸、外陰用與 V9 一致的 FIGO 2018／2021），其餘 AJCC 第 8 版。
  - **臨床（c）與病理（p）分期分開**：前綴選 p／rp 改用病理定義，選 yp 用術前治療後的表（沒有另訂的沿用病理），c／rc／yc 用臨床；換前綴時選項跟著換，新的一套沒有的勾選清掉，標題標示「病理分期表」等。定義或期別表不同的癌別：
    - 攝護腺：pT 沒有 T1、pT2 不細分（pT3a 含膀胱頸顯微侵犯）；p／yp 不分 NCCN 風險（臨床的 risk group 保留不動），已寫過一樣的 iPSA／GS 不重複。
    - 乳癌：pN 依顆數（pN1mi、pN1a–c、pN2a–b、pN3a–c），ypN 同；ypT0 ypN0（pCR）不給期別。除 anatomic stage 外，可勾 grade（Nottingham）、ER、PR、HER2（病理另有 Oncotype DX RS），算出 AJCC 第 8 版（revised）**臨床預後分期**（c）或**病理預後分期**（p），例如「cT2N0M0, grade 2, ER+, PR-, HER2-, stage IIA, clinical prognostic stage IIA」。Dx 原本已有 ER／PR／HER2／grade（任何寫法，如 ER (+) 90%、HER2 IHC 2+ FISH not amplified）會自動勾選且不重複寫；yp／yc 依 AJCC 不給預後分期；HER2 ISH equivocal 以 negative 分期；pT1–2 N0、ER+、HER2- 且 RS <11 為 IA。
    - 非 HPV 頭頸癌與頭頸皮膚癌：pN2a 含「≤3 cm 但病理 ENE(+)」，pN3b 的定義也不同。
    - HPV 相關口咽癌（V9）：pN 依顆數與病理 ENE（pN1a／pN1b／pN2／pN3），病理期別表與臨床不同（例如 T2N3：臨床 III、病理 II）。
    - 黑色素瘤：臨床 III 期不細分；病理分 IIIA–IIID。
    - 食道：病理期別要 grade（鱗癌還要腫瘤位置）；ypTNM 兩種組織型共用一張。鱗癌 pT3N0、GX、下段在表上兩列都符合，會提示人工判定。
    - 胃：臨床、病理、yp 三張表各自不同。
    - 間皮瘤（V9）：pT 依侵犯構造，不用厚度。
    - 陰莖：pN 依顆數與 ENE（cN 依觸診）。
  - 攝護腺：iPSA、Gleason（3+3…5+5，標示 Grade Group）、陽性針數／總針數；局限性（N0 M0）自動加 NCCN 風險分組（V2.2026：low、favorable／unfavorable intermediate、high、very high；very low 已併入 low）。針數沒填時寫「intermediate risk group」並提示。
  - 鍵盤：打開時游標在第一個選項，空白鍵勾選、Tab／Shift+Tab 在視窗內移動、Enter 帶入 Dx、Esc 關閉。視窗會依內容自動調整位置，放不下時只有選項區捲動，「帶入 Dx」一直看得到。
  - 定義是精簡改寫、非原文，**待科內核對**，可在「設定 → 適應症代碼 → TNM 分期表」修改（JSON）。
- **Plan**：標題旁是 Intent（勾選根治／緩和）與適應症參考。代碼有多種 regimen（例如攝護腺根治的 75.6Gy in 42fx、60Gy in 20fx、SBRT）時會列成單選，選一種再帶入；在「設定 → 適應症代碼」的 RT plan 每行寫一種 regimen 即可。regimen 寫成「… + boost …」（例如乳癌 40Gy in 15fx to whole breast + boost 10Gy in 5fx to tumor bed）時，帶入按鈕旁會出現「加 boost」勾選，取消勾選就只帶入全乳房的部分；simultaneous integrated boost 不拆。按「帶入 Plan、Indication 與 ICD」時，Indication 改用該代碼的內容；沒帶入代碼時，Indication 依 Intent 寫成 `curative RT` 或 `palliative RT`。清空 Plan 後，Indication 恢復依 Intent 產生。按「只帶入 Plan 與 ICD」則 Indication 不改，維持依 Intent 產生。
  - **劑量寫法檢查**：Plan 若寫成「60 Gy」「20 fx」（數字與單位間有空格）或「45/68Gy」（多劑量由低到高），欄位下方會出現黃色提示；按「修正」改成科內寫法（例如 `68/45Gy in 25fx to prostate/pelvic LN`，分次與 target 跟著反轉）。分次或 target 對不上的只提示、不自動改。
- **PE**：在「病歷」分頁最下方、一行高（只看得到 ECOG），其餘預設內容仍會輸出。Plan 輸入框固定 3 行高。
- 適應症參考點開後，依序是 regimen 選項、ICD、帶入按鈕；Indication 只顯示前 2 行，點一下看全文。

跨欄位一致：只要任一欄位出現「姓名：王小明」，其他欄位裡的「王小明」與「小明」也都會被遮蔽。

## 檢查報告自動裁切

在 Exam 每格貼一份**完整報告（含表頭）**，工具會判斷報告種類，只留要放進 note 的行，加上日期，並依日期由舊到新排列（「設定 → 報告裁切」可改成由新到舊或照貼上順序）。

| 報告 | 日期 | 保留 |
|---|---|---|
| 影像（MRI／CT、核醫淋巴攝影等） | 報告日期 | 檢查名稱、有 Se／Im 影像編號的病灶、IMP 到附錄為止、TNM 分期 |
| 檢驗（PSA 等 RIA） | 檢體日期 | ITEM 到 RESULT |
| Bone scan | 報告日期 | 寫明無轉移時只留結論句；否則 RESULT 全留 |
| 病理 | 發行日期 | 診斷段（折行接回）；診斷沒寫 Gleason 時補上顯微鏡段的 Gleason；pTNM |
| 手術病理（-ectomy、dissection、resection、excision） | 發行日期 | 診斷段；摘要表的 Histologic type／grade、Tumor size、Margins、LN、LVI、PNI、Extra-…invasion、ER／PR／HER2／Ki-67；寫出距離的 margin 句 |
| 乳房超音波（外科勾選表單） | 報告日期 | 固定標題「Breast sono」、有填的 A–G 項、有勾 Yes 的淋巴結、Final assessment 到 Diagnosis |

- Exam 每格高度固定，長報告在框內捲動；拖曳左框右下角可調整，右邊會跟著等高。按最後一格下方的「+」增加一格。
- 中間欄的綠色行會輸出，淡色行被裁掉。**點任一行可切換**；按「不裁切」則輸出全文。
- 只挑選、不改寫文字。找不到結論段時保留全文並提示。
- 同一份報告重複的行（例如病理摘要重抄的 Lymph node status）只留一次。
- 規則的「固定標題」：報告裡沒有檢查名稱可挑時（例如勾選表單），放在日期後面的文字。
- 一格貼多份報告也會依表頭分開。手動輸入的短句（不到 3 行）不裁切。
- 規則可在「設定 → 報告裁切」修改，並有測試區。
- **陽性發現的保護**（純規則，不用 LLM）：沒被上表選到的行，再判斷一次。
  - 明確陽性（侵犯、轉移、腫塊等，且沒有被否定）：影像報告自動保留。
  - 明確陰性或正常：裁掉。
  - 其他、看不懂的：**標黃待確認**，不會默默消失。點一下加入，或按「看過了，不用加」。輸出區上方會顯示還有幾行沒確認。
  - 病理顯微鏡段與勾選表只標示重要項目（例如 PNI present、有勾的 SV invasion）。
- 規則不可能涵蓋所有寫法（錯字、少見句型），仍請對照原報告。用詞可在「設定 → 報告裁切」增補。

## Excel 名單（新治療病人名單）

也可以**先匯入名單再一位一位整理**：按「**匯入名單…**」選一份科內格式的名單 Excel（可以只填病歷號、姓名、日期、VS），名單上 ○＝還沒整理、✓＝已整理。工具會自動帶入第一位還沒整理的病人；整理完按「加入並換下一位」會接著帶入下一位。點名字可以隨時切換。全部完成後按「**存回匯入的名單…**」另存新檔（檔名加「_整理」，原檔不動）：原本就在名單上的病人就地更新，新加的病人照根治／緩和接在後面。

1. 完成一位病人後，在右下「Excel 名單」確認欄位，按「**加入並換下一位**」。病歷號、姓名由報告表頭帶入；PRM 依 Dx 自動判斷（M1 或遠端轉移＝M、recurrence＝R、其他＝P，可修改）；Intent、PRM、VS 可從選單點選（VS 選單是這次用過的名字，關閉就清除）；Intent 由 Plan 旁勾選的根治／緩和帶入 C 或 P（帶入適應症代碼時若還沒勾，會依代碼自動勾）（緩和可依國內定義改成 Pl／Pm／Ph＝低／中／高風險）；整理者代號沿用上一位；日期、VS 每位病人各自填，換下一位時清空。
2. 全部完成後按「**匯出新 Excel**」，或「**接在既有 Excel 後面**」（另存新檔，不改原檔；重複病歷號會先詢問）。
3. 點名單上的姓名可載回修改，再按「加入名單」更新。

- 根治性排在「Palliation」分隔列上方，緩和性（Intent 以 P 開頭）排在下方。
- 加入前會提醒：空白欄位、黃色行未確認、報告屬於不同病人、ICD 與 Dx 可能不符。
- ⚠ **匯出的 Excel 含真實姓名與病歷號**（Summary、診斷、Plan 仍是遮蔽後的文字），請依院內規定保管。
- 名單只在記憶體，關閉程式就消失；還沒匯出時關閉會先提醒。
- 0.9.0 起多一欄「**性別**」（男／女／勾「其它」時填的字）。舊名單沒有這欄時，會自動加在標題列右邊第一個空欄（科內名單是 Q 欄），其他欄位不動。

## 展示名單（開會時取代直接開 Excel）

工具列按「**展示名單**」→「**開啟名單 Excel…**」（或把檔案拖進畫面），一次展示一位病人。

- 上方一行：姓名（部分遮蔽：王○明；兩個字為王○；四個字以上只留頭尾，如歐○○玲）、性別、年齡、完整病歷號、日期、VS、整理者、Intent（根治／緩和；Pl／Pm／Ph 會加註低／中／高風險）。姓名下方一行：**ECOG**（只取 PE 裡的 ECOG）與 **Initial presentation**（加上 Brief History 裡的共病與過去病史，接成一行；放不下縮字，再放不下以「…」截斷，滑鼠移上去看全文）。
- 「概要」：上排 Dx、Plan 大字，**左右各半**；下排是 **Exam 選單**（一份報告一顆按鈕，依日期由舊到新），點了會跳出**暫時視窗**放大展示該份檢查、擋住其他訊息；視窗裡 ←／→ 換上一份／下一份，Esc、「關閉」或點視窗外面回到概要。名單裡整段接在同一行的報告會自動分開：在「*」前（前面是空白或開頭；「4*3 cm」不算）分開，沒有「*」而以日期開頭的則在每個「日期＋空白」前分開；只分段，不改任何字。
- 「**RT initial note**」分頁：完整的 note（名單的 Summary 原文）。
- 換人：兩側箭頭、底部按鈕，或鍵盤 ←／→（PageUp／PageDown）、Home／End；⌘1／⌘2（Ctrl）切換概要／RT initial note。
- 「☰ 名單」：左側抽屜，分根治與 Palliation（依 Excel 的 Palliation 分隔列或 Intent），可搜尋姓名、病歷號、診斷。
- 畫面不捲動：每一格大小固定，字放不下時只縮那一格（Dx／Plan 34→24px，一定比姓名大；Initial presentation 18→13px；note 18→12px）。Dx／Plan 縮到 24px 仍放不下時，才把下方 Exam 選單的高度讓給上排；仍放不下的格子才在格內捲動。
- 舊名單沒有性別欄時，能從 Brief History（「… male patient …」）判斷的才顯示，否則顯示「性別 —」。Summary 找不到段落標題時，改顯示整段原文，不會漏內容。
- **修改**：按「編輯」（或 E 鍵）可修改這位病人的 Dx、Plan、病史、PE、Exam（編輯時的 Exam 分頁）、VS、Intent；⌘/Ctrl+Enter 完成、Esc 取消。Dx／Plan 會同時改 Excel 的診斷／Plan 欄與 Summary 裡的同一段。修改只在記憶體，按右上「**另存 Excel…**」才寫成新檔（預設檔名加「_修改」，原檔不會被覆蓋）；另存時只改有修改的格子，其他列與格式不動。需要用到整理頁的工具（適應症參考、部位選單、去識別化）時，按「**到整理頁修改**」：這位病人的內容會帶回整理頁，頂端出現黃色提示列，改完按「更新回展示名單」回到同一位（整份 Summary 會依範本重新產生），或按「取消」不變更。改了 Intent 不會自動移到 Palliation 分隔列的另一邊。
- 檔案只在記憶體讀取，不會上傳；「全螢幕」按鈕可投影用。

## 病解（向病人說明放射治療流程）

輸入區最後一個分頁「病解」，用卡通圖一步步向病人說明放療流程（整個畫面給圖，輸出區暫時隱藏）：

1. **模擬定位**：模具製作（面罩／Alpha Cradle 塑形模具，依 Dx 預設：頭頸與腦部用面罩）→ 畫定位線 → 定位前準備（勾選漲尿（先小便排空再喝水）、排空膀胱、排空直腸、呼吸調控、rectal marker、喝顯影劑、靜脈注射顯影劑，勾了才出現圖）→ 電腦斷層。
2. **治療計畫**：依 Dx（與性別）顯示該部位的 coronal 解剖圖（腦、頭頸、乳房、胸腔、上腹、男／女骨盆、骨骼、淋巴），可改選，並可用滑鼠在圖上畫出治療範圍；尚未輸入 Dx 時顯示治療計畫範例圖。註明「等待時間以主治醫師說明為主」。
3. **上機治療**：直線加速器上用模具固定、雷射對定位線；勾 IGRT（自費）會出現 CBCT 對位圖（醫師在治療室外確認影像）。註明一次治療通常 < 10 分鐘、治療期間每 1–2 週門診一次。

圖片是開發時用 AI 生成、經科內確認的卡通圖，隨程式打包（`src/assets/edu/`），執行時不連網，也不顯示病人姓名或病歷號；勾選與畫筆只在記憶體，換下一位時清除。

## 防誤關與外觀

- 不自動存檔（規格要求病歷不寫入硬碟）。改成關閉或重新整理前提醒：名單還沒匯出、展示名單的修改還沒另存、或正在整理的病歷還沒加入名單時，會先詢問。
- 「設定 → 顯示與備份 → 外觀」：淺色（預設）、深色、跟隨系統。

## 適應症參考與 NCCN

Plan 上方會依 Dx 的癌別與 TNM 列出科內代碼表（54 組：原名單 Excel `code` 工作表的 36 組，2026-12 依文獻更新並新增 18 組）的候選，選用後帶入 Plan 與 ICD。可在「設定 → 適應症代碼」修改。舊版升級時，沒改過的代碼會換成新版並補上新代碼，自己改過的代碼保持原樣。代碼內文標「待核對」處尚未查證原文。

- 候選只是文字比對，**不是治療建議**；代碼表的文獻與劑量可能不是最新，需由科內更新。
- 工具**不含 NCCN 指引內容**（受著作權保護），「開啟 NCCN」只會用系統瀏覽器開啟 nccn.org，需自行登入；不送出病人資料。7 個癌別頁面的網址已查證，其餘連到總目錄。

## 網頁版（GitHub Pages）

不想安裝時，可以直接開網頁版的連結使用，功能與桌面版相同，但**沒有本機 LLM**。

- **病歷不會離開電腦**：網站只負責傳送程式檔，貼上的內容都在瀏覽器裡處理。網頁的安全設定（CSP `connect-src 'self'`）禁止頁面連到其他網址，也沒有任何統計或追蹤程式。
- **設定存在瀏覽器**：換電腦或換瀏覽器時，請用「設定 → 顯示與備份」匯出、匯入。
- **Excel 名單**：匯出的檔會以下載方式存檔；「接在既有 Excel 後面」會另存成 `原檔名_更新.xlsx`，不會改到原檔。
- **可離線使用**：開過一次後，沒有網路也能開（只快取程式檔，病歷與名單不會被存下）。有網路時每次打開都會取得最新版。
- **使用前請確認醫院規定**：部分醫院不允許用外部網站處理病歷，即使資料不會送出。

發布方式：推到 `main` 後，GitHub Actions（`.github/workflows/pages.yml`）會先跑測試，再用 `node scripts/build-web.js` 產生 `web/` 並發布。第一次要在 repo 的 Settings → Pages → Source 選「GitHub Actions」。本機預覽可執行 `node scripts/build-web.js`，再用任一靜態伺服器開啟 `web/`。

開發用測試：`npm test`（單元測試）、`npm run smoke`（桌面版實機操作＋截圖，虛構資料）、`node scripts/build-web.js && npm run webtest`（網頁版：無對外連線、離線可用；`BASE=正式網址` 測線上版）、`npm run phiscan`（推送前個資比對，只在有真實檔案的電腦上能跑）。

## 為什麼選 Electron（而不是 Tauri）

| | Electron | Tauri |
|---|---|---|
| 安裝檔大小 | 大（約 120 MB） | 小（約 5–15 MB） |
| 開發環境 | 只需 Node.js | 還需要 Rust 工具鏈，以及各平台的 WebView 相依套件 |
| 跨平台一致性 | 內建同一版 Chromium，Win/Mac 畫面與行為一致 | 用系統 WebView（Win: WebView2、Mac: WebKit），行為可能有差異 |
| 從 Mac 打包 Windows 安裝檔 | 可以（本專案已驗證） | 需要 Windows 機器或 CI |

這個工具的邏輯全部是 JavaScript，而 Electron 的優點正好是**環境單純、兩個平台行為一致、在一台 Mac 上就能產出兩種安裝檔**。代價只有安裝檔比較大，用在內部少數幾台電腦上影響不大。

## 開發與執行

需要 Node.js（已在 v24 測試）。

```bash
npm install        # 第一次
npm start          # 開啟程式
npm test           # 執行去識別化單元測試
```

## 打包安裝檔

```bash
npm run dist:mac   # → dist/MedRecordFormatter-<版本>-mac-x64.dmg、-mac-arm64.dmg
npm run dist:win   # → dist/MedRecordFormatter-<版本>-win-x64.exe
npm run dist       # 兩者都打包
```

- Mac 的 `x64` 版給 Intel Mac，`arm64` 版給 M 系列晶片的 Mac。
- 在 Mac 上可以直接打包 Windows 版。也可以用 `.github/workflows/build.yml`，在 GitHub Actions 上用真實的 Windows／macOS 機器打包。
- 安裝檔**未做程式碼簽章**（簽章需要付費憑證），所以第一次開啟時會被系統擋下：
  - **macOS**：在 App 上按右鍵 →「打開」→ 再按「打開」。如果還是被擋，執行 `xattr -dr com.apple.quarantine "/Applications/病歷整理工具.app"`。
  - **Windows**：SmartScreen 跳出警告時，按「其他資訊」→「仍要執行」。

### 多台電腦

每台電腦各自安裝即可。設定（範本、規則、關鍵字）可在「設定 → 顯示與備份 → 匯出全部設定」，再到另一台電腦匯入。設定檔不含任何病歷內容。

## 輸出範本

內建範本是 **RT initial note**（依 `RT_initial_note_template_plain.docx`）：PE 的常規內容會預先填好，可直接修改；其餘欄位留空待填。

範本是 JSON 檔，不寫死在程式流程裡。可以在「設定 → 輸出範本」直接編輯，或匯入檔案。範例見 [templates/](templates/)，其中 `RT_initial_note.json` 就是內建範本。

| 設定 | 說明 |
|---|---|
| `sections` | 依序列出欄位。每個欄位是一個輸入框，輸出也照這個順序 |
| `sections[].default` | 每份 note 都要有的內容，會預先填入輸入框。**不要放病人資料**（會存進設定檔） |
| `sections[].format` | 這個欄位專用的格式，例如 `{title}:\n{content}`；空白則沿用 `sectionFormat` |
| `sections[].itemPrefix` | 條列符號，例如 `*`。每筆報告併成一段並加上符號；行首是日期（`2026/11/16`）或該符號時算新的一筆；整欄都沒有日期時，以空白行分筆 |
| `sections[].auto` | 自動文句，例如 `A {age}-year-old {sex} patient with {dx}[, comorbid {comorbid}]`。`{dx}` 引用其他欄位的 id；`{age}` 這類非欄位名稱會變成標題旁的小輸入框；`[ … ]` 內的欄位都沒填時整段省略。手動改過就不再自動更新，清空後恢復 |
| `sections[].multi` | 預設幾格，每格一項，可按「+」增加；搭配 `itemPrefix` 時每格併成一段、各自換行。Exam 預設 2 |
| `sections[].clip` / `sort` | `clip: true` 自動裁切貼上的報告；`sort: "asc"` 各項依日期由舊到新（預設）、`"desc"` 由新到舊、`""` 照貼上順序 |
| `sections[].rows` / `order` / `top` | `rows` 輸入框固定幾行高（Initial presentation、Dx、PE 為 1）；`order` 輸入框的排列順序，小的在上（Initial presentation 1、Dx 2、Plan 3、Exam 4、PE 9）；舊的 `top: true` 仍可用。**都不影響輸出順序** |
| `sections[].tab` | 輸入框放在另一個分頁，例如 Exam 的 `"tab": "Exam"`；空白＝主分頁「病歷」。不影響輸出順序 |
| `sections[].attachTo` | 不顯示輸入框，把小欄位放到另一個欄位的標題旁，例如 Brief History 放在 `presentation`、Indication 放在 `plan`（需有 `auto`） |
| `fields` | 小欄位的定義：`label` 標籤、`map` 代碼對照（如 `{"m":"male","f":"female"}`）、`optional` 沒填就省略而不顯示 `___`、`wide` 較寬的輸入框（共病、病史） |
| `sectionFormat` | 共用欄位格式。可用變數：`{title}`、`{content}`、`{date}`、`{template}` |
| `separator` | 欄位之間的分隔字串 |
| `header` / `footer` / `headerSeparator` | 開頭、結尾文字，以及它們與內文的間隔 |
| `skipEmpty` / `emptyText` | 空白欄位要略過，或保留標題並顯示替代文字 |

**從 0.1.0 升級**：沒改過的通用範本會自動換成 RT initial note。遮蔽規則若曾存進設定檔，會沿用舊版；請到「設定 → 遮蔽規則」按「還原預設規則」再儲存，才會套用新版修正（自訂規則請先匯出備份）。

## 去識別化規則

**第一層：規則比對**（設定 → 遮蔽規則，可新增、修改、停用，並有即時測試區）

| 類別 | 偵測方式 |
|---|---|
| 姓名 | 「姓名：／病人：／家屬：／醫師：」後的名字，並擴散到全文；常見姓氏＋稱謂（王先生、林阿嬤）；Mr./Dr. + 英文名；內文的完整姓名＋職稱或稱謂（王大明醫師、林小華 主任、陳大文先生）；職稱後空一格的姓名（判讀醫師 蔡宗翰）；家屬稱謂後的姓名（女兒王小美陪同）；字間有空格的姓名（王 大 明）；英文簽名欄（Reported by:、Radiologist:） |
| 醫護人員 | 常見姓氏＋職稱（陳醫師、林護理師） |
| 身分證字號 | 英文字母 + 9 碼數字，包含新、舊式居留證；**刻意不驗檢查碼**，寧可多遮也不要漏掉 |
| 病歷號、健保卡號 | 「病歷號：／MRN：／Chart No.」等標記後的號碼 |
| 電話 | 台灣手機、市話，以及「電話：」標記後的號碼 |
| Email | 標準格式 |
| 出生日期 | 只遮「出生日期：／生日：／DOB：」後的日期；**一般臨床日期不遮**，以保留時序 |
| 院內報告 | 表頭「【病歷號 姓名】」、開單日期下一行的醫師、Dr. 後的姓名、證書字號、病理編號 |
| 地址 | 「地址：」後到逗號或換行為止；縣市開頭的地址；「…路…號」格式 |

規則欄位說明：`group` 表示只遮蔽第幾個括號群組（0 = 整段），`propagate` 表示找到後全文相同字串都遮蔽。

**關鍵字清單**：每行一個固定要遮蔽的字串，例如機構名稱，格式為 `字串 | 標籤`。⚠ 這份清單會存進設定檔，所以**不要放個別病人的名字**。遇到這種情況，請用主畫面的「遮蔽選取文字」，只在本次有效。

**已知限制**：沒有任何標記的人名（例如「今天和美玲一起來」），規則比對抓不到。這類狀況請人工補遮，或開啟 LLM 輔助偵測。

## 選用：本機 LLM 輔助偵測（預設關閉）

勾選上方的「LLM 輔助」，缺少的東西會列在同一個視窗（檔案大小、依實測網速估算的時間、磁碟空間），**按一次同意就全部自動完成**：

1. **安裝 [Ollama](https://ollama.com)**：從官方 GitHub 下載最新版，SHA-256 檢查碼與數位簽章（macOS：Team ID `3MU9H2V9Y9`；Windows：`Ollama Inc.`）都正確才安裝，否則刪除並停止。不需要管理者權限：Windows 裝在使用者資料夾；Mac 無法寫入 `/Applications` 時改裝到 `~/Applications`。
2. **下載模型**：可取消，下次會從中斷處繼續。
3. **關閉雲端功能**：在 `~/.ollama/server.json` 寫入 `disable_ollama_cloud: true`（全新安裝時在第一次啟動前就寫好），並向 Ollama 確認已關閉。確認不了就不啟用。

無法自動安裝時（防火牆、單位政策等）會改為提供官方下載頁面。公務電腦請先確認單位允許安裝軟體。

模型已存在但雲端功能開著時，也會先詢問並關閉。要還原雲端功能，把該設定改成 `false` 後重新啟動 Ollama。
用 Homebrew 或命令列啟動的 Ollama 無法自動重新啟動，請依提示手動處理。瀏覽器版沒有這個流程。

運作方式：規則遮蔽完成後，把**已遮蔽的文字**交給本機模型，請它找出還沒遮到的個資。模型回報的字串必須確實出現在原文中，才會被遮蔽（防止模型自己編造）。

> 註：`qwen2.5:7b` 只是撰寫時的建議模型（繁中能力不錯，一般筆電跑得動），模型名稱與版本會隨時間更新，請以 [Ollama 模型庫](https://ollama.com/library) 當下的清單為準。7B 等級的模型需要大約 8 GB 以上的記憶體，沒有 GPU 時每次分析可能要數秒到數十秒。LLM 也會漏判或誤判。

## 隱私設計

- 畫面程序**封鎖所有 http/https/ws 請求**，只載入本機檔案（Content-Security-Policy 加上主程序的 `webRequest` 雙重攔截）。
- LLM 請求由主程序代發，程式碼層級**只允許** `localhost`／`127.0.0.1`／`::1`，其他位址一律拒絕。
- 拒絕 Ollama 雲端模型（位址雖是本機，內容卻會轉送外部）：送出病歷前先檢查模型名稱與模型資訊。
- 程式只在使用者勾選 LLM 輔助、且缺少 Ollama 或模型時連網：向 `api.github.com`／`github.com` 取得 Ollama 官方安裝檔，向 `registry.ollama.ai` 查詢大小與測速，再由 Ollama 下載模型。只送出模型名稱，不含病歷。
- 沒有任何分析、追蹤、錯誤回報或自動更新功能。
- 關閉 Chromium 拼字檢查（Windows 版拼字檢查會連網下載字典）。
- 貼上的內容只存在記憶體中。只有使用者按下「下載」或「匯出 Excel」時才會寫檔；關閉程式後，結束時也會清除 Chromium 快取。
- 硬碟上只存一個設定檔，位置可在「設定 → 顯示與備份」查看：
  - macOS：`~/Library/Application Support/病歷整理工具/config.json`
  - Windows：`%APPDATA%\病歷整理工具\config.json`

## 驗收清單

| 項目 | 狀態 |
|---|---|
| 貼上含姓名、身分證字號、地址的文字，即時顯示遮蔽結果 | ✅ 單元測試與 Electron 實機測試都通過 |
| 斷網時所有功能照常 | ✅ 程式完全不需要網路；畫面程序對外的請求已實測會被擋下 |
| 依範本欄位排列，可一鍵複製與下載 | ✅ |
| 兩台不同電腦安裝後都能執行 | ⏳ 安裝檔已產出，packaged Mac 版已實測可以啟動；**Windows 版需要在實機上驗證** |

## 專案結構

```
src/main/main.js        Electron 主程序（網路封鎖、檔案儲存、LLM 代發）
src/main/ollama.js      安裝 Ollama、下載模型、關閉雲端功能
src/main/preload.js     提供給畫面的最小 API
src/renderer/           介面（HTML/CSS/JS，不需要建置步驟）
src/shared/deid.js      去識別化引擎（純函式）
src/shared/defaults.js  預設規則與範本
src/main/xlsx.js        Excel 名單讀寫（直接修改 XML，保留原格式）
src/assets/             空白名單範本（不含病人資料）
src/shared/codes.js     適應症代碼表與候選比對
src/shared/roster.js    名單共用邏輯
src/shared/present.js   展示名單：切段、姓名部分遮蔽（純函式）
src/renderer/present-view.js  展示名單畫面
src/shared/clip.js      檢查報告裁切（純函式）
src/shared/format.js    依範本組成輸出文字（純函式）
src/shared/llm.js       本機 LLM（Ollama）介面
tests/                  單元測試（node --test）
templates/              範本 JSON 範例
```

### 備選：瀏覽器版（Cloudflare Pages）

`src/` 目錄是純靜態網頁，直接放上任何靜態主機（例如 Cloudflare Pages，把 `src` 設為輸出目錄，開啟 `/renderer/index.html`）就能運作，所有處理一樣在瀏覽器內完成，設定則存在 localStorage。不過以醫療資料來說，仍然建議優先使用桌面版。瀏覽器版如果要使用 LLM，需要另外設定 Ollama 的 `OLLAMA_ORIGINS` 允許該網域。
