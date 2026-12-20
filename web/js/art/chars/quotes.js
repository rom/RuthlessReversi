// Ruthless banter: every character × every kind × ≥3 lines, as [English, Swedish] pairs.
// Kinds (seen from the opponent character's point of view):
//   intro        greeting when the match starts
//   taunt        idle trash talk during the game
//   goodMove     the character just made a strong move
//   corner       the character just took a corner
//   playerCorner the player just took a corner
//   worried      the character is losing
//   win          the character won the match
//   lose         the character lost the match
//   pass         a turn was passed (usually the player, out of moves)

export const QUOTE_KINDS = ['intro', 'taunt', 'goodMove', 'corner', 'playerCorner', 'worried', 'win', 'lose', 'pass'];

export const QUOTES = {
  greta: {
    intro: [
      ['Come in, dear! Have some cake. You will need the strength.', 'Kom in, kära du! Ta en bit kaka. Du kommer att behöva orken.'],
      ['My roses took forty years. Beating you will take forty moves.', 'Mina rosor tog fyrtio år. Att slå dig tar fyrtio drag.'],
      ['Sit down, sweetheart. Grandma is going to teach you a lesson.', 'Sätt dig, gullet. Nu ska mormor lära dig en läxa.'],
    ],
    taunt: [
      ['You play like my late husband. He also lost.', 'Du spelar som min salig make. Han förlorade också.'],
      ['More tea? You look a little pale.', 'Mer te? Du ser lite blek ut.'],
      ['Every garden needs weeding, dear. Today, that is you.', 'Varje trädgård behöver rensas, kära du. I dag är det du.'],
    ],
    goodMove: [
      ['Snip, snip! Pruned you right back.', 'Klipp, klipp! Där beskar jag dig ordentligt.'],
      ['Oh, did that hurt? Grandma is so sorry. Not really.', 'Oj, gjorde det ont? Mormor är så ledsen. Inte alls, faktiskt.'],
      ['Look at that row bloom. All mine.', 'Titta så den raden blommar. Helt min.'],
    ],
    corner: [
      ['A corner! Like a sunny spot for my tomatoes.', 'Ett hörn! Som en solig plats för mina tomater.'],
      ['Grandma always gets the best seat in the house.', 'Mormor får alltid den bästa platsen.'],
      ['Planted firmly. Nothing uproots me now.', 'Stadigt planterad. Nu rycker ingen upp mig.'],
    ],
    playerCorner: [
      ['Well! Someone has been eating their vegetables.', 'Jaså! Någon har visst ätit upp sina grönsaker.'],
      ['Cheeky. I shall remember that at dessert.', 'Fräckt. Det ska jag minnas när efterrätten serveras.'],
      ['Hmph. Even a weed finds a corner sometimes.', 'Hmpf. Till och med ogräs hittar ett hörn ibland.'],
    ],
    worried: [
      ['Oh dear, my knitting has come undone.', 'Oj då, nu har stickningen repats upp.'],
      ['Grandma just needs her glasses... and a miracle.', 'Mormor behöver bara sina glasögon... och ett mirakel.'],
      ['This is not how the cake was supposed to rise.', 'Det var inte så här kakan skulle jäsa.'],
    ],
    win: [
      ['There we are. Now finish your cake, dear.', 'Så där ja. Ät nu upp din kaka, kära du.'],
      ['Come back any time. I love a good harvest.', 'Kom gärna tillbaka. Jag älskar en god skörd.'],
      ['Forty years of weeding, and you were the easiest.', 'Fyrtio år av rensning, och du var det lättaste ogräset.'],
    ],
    lose: [
      ['Well! Take a jar of jam. You earned it.', 'Jaså! Ta en burk sylt. Du har förtjänat den.'],
      ['My roses will hear about this.', 'Det här ska mina rosor få höra.'],
      ['Beginner\'s luck. Grandma remembers everything.', 'Nybörjartur. Mormor glömmer ingenting.'],
    ],
    pass: [
      ['No moves? Sit still and let Grandma work.', 'Inga drag? Sitt still och låt mormor arbeta.'],
      ['Passing, dear? That is what happens to weeds.', 'Står du över, kära du? Så går det för ogräs.'],
      ['A little rest. Have another biscuit.', 'En liten vilopaus. Ta en kaka till.'],
    ],
  },
  pip: {
    intro: [
      ['Hi! I\'ve composted tougher opponents than you.', 'Hej! Jag har komposterat tuffare motståndare än dig.'],
      ['Greta says I\'m ready. Let\'s find out on you!', 'Greta säger att jag är redo. Vi testar på dig!'],
      ['My cactus believes in me. Nobody believes in you.', 'Min kaktus tror på mig. Ingen tror på dig.'],
    ],
    taunt: [
      ['Your strategy needs more sunlight. And fertiliser.', 'Din strategi behöver mer solljus. Och gödsel.'],
      ['I talk to my plants. They play better than you.', 'Jag pratar med mina växter. De spelar bättre än du.'],
      ['Is that a move or are you just wilting?', 'Är det där ett drag eller vissnar du bara?'],
    ],
    goodMove: [
      ['Whoa! Did you see that? I saw that!', 'Wow! Såg du det där? Jag såg det!'],
      ['Photosynthesis! I turned you green with envy.', 'Fotosyntes! Nu är du grön av avund.'],
      ['Flip, flip, flippity flip!', 'Vänd, vänd, vändelivänd!'],
    ],
    corner: [
      ['Corner! Greta is going to be SO proud.', 'Hörnet! Greta kommer att bli SÅ stolt.'],
      ['Rooted in the corner like a happy oak.', 'Rotad i hörnet som en glad ek.'],
      ['Mine! Nobody touches my corner bed.', 'Min! Ingen rör min hörnrabatt.'],
    ],
    playerCorner: [
      ['Hey! That was my sunny spot!', 'Hallå! Det där var min soliga plats!'],
      ['Uh-oh. My cactus is frowning.', 'Oj då. Min kaktus rynkar pannan.'],
      ['Okay, okay, lucky sprout.', 'Okej, okej, lyckosam liten grodd.'],
    ],
    worried: [
      ['I think I overwatered my plan.', 'Jag tror att jag övervattnade min plan.'],
      ['Greta never said it would get this prickly.', 'Greta sa aldrig att det skulle bli så taggigt.'],
      ['Uh... is it too late to replant?', 'Öh... är det för sent att plantera om?'],
    ],
    win: [
      ['I WON! I have to tell the tomatoes!', 'JAG VANN! Det måste jag berätta för tomaterna!'],
      ['Apprentice? More like master gardener!', 'Lärling? Snarare mästerträdgårdsmästare!'],
      ['You got composted! Good for the soil, though.', 'Du blev komposterad! Bra för jorden i alla fall.'],
    ],
    lose: [
      ['Aww. My cactus is going to be so disappointed.', 'Åh nej. Min kaktus kommer att bli så besviken.'],
      ['Fine. You grow on me. Like moss.', 'Okej då. Du växer på mig. Som mossa.'],
      ['Rematch after I repot my feelings.', 'Revansch när jag har planterat om mina känslor.'],
    ],
    pass: [
      ['No moves? Dormant season, huh?', 'Inga drag? Vinterdvala, va?'],
      ['You pass! More sunshine for me!', 'Du står över! Mer solsken till mig!'],
      ['That\'s okay, seeds need rest too.', 'Det gör inget, frön behöver också vila.'],
    ],
  },
  amelie: {
    intro: [
      ['Bonjour. Your order is one humiliating defeat, yes?', 'Bonjour. Du beställde en förnedrande förlust, eller hur?'],
      ['I will froth you like milk. Sit.', 'Jag ska skumma dig som mjölk. Sätt dig.'],
      ['One espresso, one game, zero chance. For you.', 'En espresso, ett parti, noll chans. För dig.'],
    ],
    taunt: [
      ['You play like decaf. No kick.', 'Du spelar som koffeinfritt. Ingen spark alls.'],
      ['I have seen better moves from a sugar cube.', 'Jag har sett bättre drag från en sockerbit.'],
      ['Tick tock. Your latte is getting cold.', 'Tick tack. Din latte kallnar.'],
    ],
    goodMove: [
      ['Voilà. Like a perfect rosetta.', 'Voilà. Som en perfekt rosett i mjölkskummet.'],
      ['Strong and bitter. Like my espresso.', 'Starkt och beskt. Som min espresso.'],
      ['Ah, the crema of strategy.', 'Ah, strategins crema.'],
    ],
    corner: [
      ['The corner table is reserved. For me.', 'Hörnbordet är reserverat. För mig.'],
      ['C\'est magnifique. My corner.', 'C\'est magnifique. Mitt hörn.'],
      ['I always take the best seat in the café.', 'Jag tar alltid den bästa platsen på kaféet.'],
    ],
    playerCorner: [
      ['Pardon? That was my table!', 'Pardon? Det där var mitt bord!'],
      ['Hmph. Lucky. Like finding foam on instant coffee.', 'Hmpf. Tur. Som skum på snabbkaffe.'],
      ['You spilled into my corner. Rude.', 'Du spillde in i mitt hörn. Oförskämt.'],
    ],
    worried: [
      ['Mon dieu, my milk is curdling.', 'Mon dieu, min mjölk håller på att skära sig.'],
      ['I need a double shot. Immediately.', 'Jag behöver en dubbel shot. Genast.'],
      ['This is... not my cup of coffee.', 'Det här är... inte min kopp kaffe.'],
    ],
    win: [
      ['Merci. The bill is on your pride.', 'Merci. Notan betalar din stolthet.'],
      ['Served hot. Come again.', 'Serverat varmt. Välkommen åter.'],
      ['Another happy customer... for me.', 'Ännu en nöjd kund... nämligen jag.'],
    ],
    lose: [
      ['Pfft. The beans were stale today.', 'Pff. Bönorna var gamla i dag.'],
      ['Fine. Your next latte is free. Small size.', 'Okej. Nästa latte bjuder jag på. Liten storlek.'],
      ['I will remember your face. And your order.', 'Jag kommer att minnas ditt ansikte. Och din beställning.'],
    ],
    pass: [
      ['No moves? Take a coffee break.', 'Inga drag? Ta en kafferast.'],
      ['Pass. Like skim milk. Nothing there.', 'Pass. Som lättmjölk. Inget där.'],
      ['While you wait, I steam more milk.', 'Medan du väntar skummar jag mer mjölk.'],
    ],
  },
  oskar: {
    intro: [
      ['Hej. I wrote an engine that beats you. I am the engine.', 'Hej. Jag skrev en motor som slår dig. Jag är motorn.'],
      ['Let\'s ship this game. Your loss goes to production.', 'Nu shippar vi det här partiet. Din förlust går till produktion.'],
      ['Your strategy has a few bugs. I\'ll file a report.', 'Din strategi har några buggar. Jag skriver en felrapport.'],
    ],
    taunt: [
      ['Your moves need refactoring. All of them.', 'Dina drag behöver refaktoreras. Allihop.'],
      ['That code would never pass review.', 'Den koden skulle aldrig gå igenom granskning.'],
      ['I\'d explain, but you wouldn\'t get it. It\'s quite niche.', 'Jag skulle förklara, men du skulle inte fatta. Det är rätt smalt.'],
    ],
    goodMove: [
      ['Optimal. As benchmarked.', 'Optimalt. Precis enligt benchmark.'],
      ['Clean, elegant, merged.', 'Rent, elegant, mergat.'],
      ['O(1) to find. O(no) for you.', 'O(1) att hitta. O(nej) för dig.'],
    ],
    corner: [
      ['Corner acquired. Stable state reached.', 'Hörn erhållet. Stabilt tillstånd uppnått.'],
      ['git commit -m "took corner"', 'git commit -m "tog hörnet"'],
      ['That corner was on my roadmap.', 'Det hörnet fanns med i min färdplan.'],
    ],
    playerCorner: [
      ['Huh. That\'s an edge case.', 'Hm. Det där är ett kantfall.'],
      ['Unexpected input. Rolling back...', 'Oväntad indata. Rullar tillbaka...'],
      ['I didn\'t write a test for that.', 'Jag skrev inget test för det där.'],
    ],
    worried: [
      ['It works on my machine, I swear.', 'Det funkar på min dator, jag lovar.'],
      ['Stack overflow. Emotionally.', 'Stack overflow. Känslomässigt.'],
      ['Who deployed on a Friday?', 'Vem deployade på en fredag?'],
    ],
    win: [
      ['Tests pass. You don\'t.', 'Testerna går igenom. Det gör inte du.'],
      ['Shipped. Closing your ticket as "won\'t fix".', 'Levererat. Stänger ditt ärende som "åtgärdas ej".'],
      ['Fika is on me. Victory fika.', 'Jag bjuder på fika. Segerfika.'],
    ],
    lose: [
      ['That\'s not a bug, that\'s a feature.', 'Det där är ingen bugg, det är en funktion.'],
      ['I\'ll be rewriting myself in Rust.', 'Jag ska skriva om mig själv i Rust.'],
      ['Fine. Opening a post-mortem.', 'Okej. Jag öppnar en incidentrapport.'],
    ],
    pass: [
      ['No valid moves. Null pointer.', 'Inga giltiga drag. Nollpekare.'],
      ['Pass. Your function returned void.', 'Pass. Din funktion returnerade void.'],
      ['Skipping your turn. Like a failing test.', 'Hoppar över din tur. Som ett trasigt test.'],
    ],
  },
  bertil: {
    intro: [
      ['Did I ever tell you about the time I beat the mayor? Sit down.', 'Har jag berättat om när jag slog borgmästaren? Sätt dig.'],
      ['Ah, a young challenger. Reminds me of 1974...', 'Ah, en ung utmanare. Påminner mig om 1974...'],
      ['Make yourself comfortable. This story ends with you losing.', 'Gör dig hemmastadd. Den här historien slutar med att du förlorar.'],
    ],
    taunt: [
      ['Where was I? Oh yes, winning.', 'Var var jag? Jo, just det, jag vann.'],
      ['Back in my day, people thought before moving.', 'På min tid tänkte man efter innan man drog.'],
      ['That move reminds me of my cousin. He lost too.', 'Det där draget påminner om min kusin. Han förlorade också.'],
    ],
    goodMove: [
      ['And THAT, my friend, is the moral of the story.', 'Och DET, min vän, är sensmoralen.'],
      ['Ha! Just like the winter of \'82.', 'Ha! Precis som vintern -82.'],
      ['The old man still has it.', 'Gubben har det fortfarande i sig.'],
    ],
    corner: [
      ['A corner! Like my favourite armchair.', 'Ett hörn! Som min favoritfåtölj.'],
      ['I\'ll settle in here for the rest of the story.', 'Här sätter jag mig till rätta resten av historien.'],
      ['Corners, my boy, are where legends sit.', 'Hörn, min gosse, är där legender sitter.'],
    ],
    playerCorner: [
      ['Hm! That reminds me of a story I\'d rather not tell.', 'Hm! Det påminner om en historia jag helst inte berättar.'],
      ['Well now. The plot thickens.', 'Jaså minsann. Nu tätnar intrigen.'],
      ['Steady, Bertil. Steady.', 'Lugn, Bertil. Lugn.'],
    ],
    worried: [
      ['I seem to have lost the thread...', 'Jag verkar ha tappat tråden...'],
      ['This chapter is going badly.', 'Det här kapitlet går dåligt.'],
      ['Where did I put my good moves?', 'Var lade jag mina bra drag?'],
    ],
    win: [
      ['And they all lived happily ever after. Me especially.', 'Och så levde de lyckliga i alla sina dagar. Särskilt jag.'],
      ['The end. Want to hear it again?', 'Slut. Vill du höra den igen?'],
      ['I\'ll add you to the story. As the loser.', 'Du får vara med i historien. Som förloraren.'],
    ],
    lose: [
      ['Well. That will be a short story.', 'Tja. Det blir en kort historia.'],
      ['I let you win. For the plot.', 'Jag lät dig vinna. För handlingens skull.'],
      ['Don\'t tell anyone at the family dinner.', 'Säg inget till någon på släktmiddagen.'],
    ],
    pass: [
      ['No moves? Let me tell you a story meanwhile.', 'Inga drag? Då berättar jag en historia under tiden.'],
      ['Passing, eh? Reminds me of my old Volvo.', 'Står över, va? Påminner om min gamla Volvo.'],
      ['Take your time. I have anecdotes.', 'Ta den tid du behöver. Jag har anekdoter.'],
    ],
  },
  tiffany: {
    intro: [
      ['Hi chat! Today we\'re destroying a total noob!', 'Hej chatten! I dag krossar vi en total nybörjare!'],
      ['Smile for the stream! You\'ll be the thumbnail.', 'Le mot streamen! Du blir miniatyrbilden.'],
      ['Two million followers are watching you lose. No pressure!', 'Två miljoner följare ser dig förlora. Ingen press!'],
    ],
    taunt: [
      ['Chat says you\'re cringe. Chat is right.', 'Chatten säger att du är pinsam. Chatten har rätt.'],
      ['Could you lose faster? My viewers get bored.', 'Kan du förlora lite fortare? Mina tittare blir uttråkade.'],
      ['Like and subscribe to watch you lose again!', 'Gilla och prenumerera för att se dig förlora igen!'],
    ],
    goodMove: [
      ['Clip it! CLIP IT!', 'Klippa det! KLIPP DET!'],
      ['That move is going viral.', 'Det där draget kommer att gå viralt.'],
      ['Chat is spamming hearts!', 'Chatten spammar hjärtan!'],
    ],
    corner: [
      ['Corner! That\'s a sponsored corner, by the way.', 'Hörnet! Det där är förresten ett sponsrat hörn.'],
      ['Ring light, camera, corner!', 'Ringlampa, kamera, hörn!'],
      ['Add that to the highlight reel.', 'Lägg till det i höjdpunkterna.'],
    ],
    playerCorner: [
      ['Uh, chat, that didn\'t happen. Edit it out.', 'Öh, chatten, det där hände inte. Klipp bort det.'],
      ['Okay that was rude. Blocked.', 'Okej, det var elakt. Blockerad.'],
      ['Totally planned. For content.', 'Helt planerat. För innehållets skull.'],
    ],
    worried: [
      ['Chat, my Wi-Fi is lagging. Seriously.', 'Chatten, mitt wifi laggar. Seriöst.'],
      ['Is the stream still live? Can we stop?', 'Sänds streamen fortfarande? Kan vi sluta?'],
      ['This is a social experiment, okay?', 'Det här är ett socialt experiment, okej?'],
    ],
    win: [
      ['GG EZ! Don\'t forget to follow!', 'GG lätt! Glöm inte att följa!'],
      ['That\'s going straight to my highlights.', 'Det där åker rakt in bland mina höjdpunkter.'],
      ['Thanks for the content, noob!', 'Tack för innehållet, nybörjare!'],
    ],
    lose: [
      ['Chat, it was a social experiment!', 'Chatten, det var ett socialt experiment!'],
      ['Ugh. Stream ended. Totally unrelated.', 'Usch. Streamen bröts. Helt orelaterat.'],
      ['My ring light was in my eyes!', 'Ringlampan bländade mig!'],
    ],
    pass: [
      ['You have to pass? Chat is laughing.', 'Måste du stå över? Chatten skrattar.'],
      ['Skip! Like an ad.', 'Hoppa över! Som en reklamsnutt.'],
      ['Buffering... still buffering...', 'Buffrar... buffrar fortfarande...'],
    ],
  },
  rex: {
    intro: [
      ['GLHF. Mostly GL for you, you\'ll need it.', 'GLHF. Mest GL till dig, du behöver det.'],
      ['Warming up my APM. You should warm up your excuses.', 'Värmer upp min APM. Värm du upp dina ursäkter.'],
      ['Ranked match. Your rank is about to drop.', 'Rankad match. Din rank är på väg nedåt.'],
    ],
    taunt: [
      ['You\'re playing on low settings, huh?', 'Du kör visst på låga inställningar, va?'],
      ['Is your controller unplugged?', 'Är din handkontroll urkopplad?'],
      ['Skill issue. Massive skill issue.', 'Skillproblem. Gigantiskt skillproblem.'],
    ],
    goodMove: [
      ['Combo! Triple flip!', 'Kombo! Trippelvändning!'],
      ['Frame perfect.', 'Bildrutsperfekt.'],
      ['Get rekt.', 'Krossad.'],
    ],
    corner: [
      ['CLUTCH corner!', 'CLUTCH-hörn!'],
      ['Camping this corner all game.', 'Jag campar i det här hörnet hela matchen.'],
      ['Objective secured.', 'Målet säkrat.'],
    ],
    playerCorner: [
      ['Lag! That was lag!', 'Lagg! Det där var lagg!'],
      ['Nerf corners, seriously.', 'Nerfa hörnen, på riktigt.'],
      ['Okay, okay, nice one. Doesn\'t count.', 'Okej, okej, snyggt. Räknas inte.'],
    ],
    worried: [
      ['My mouse is dying. Not me. The mouse.', 'Min mus håller på att dö. Inte jag. Musen.'],
      ['Need a respawn here...', 'Behöver en respawn här...'],
      ['This map is unbalanced.', 'Den här banan är obalanserad.'],
    ],
    win: [
      ['GG. Easy clap.', 'GG. Lätt match.'],
      ['Victory royale, baby!', 'Seger, baby!'],
      ['Add it to the trophy shelf.', 'In med den på pokalhyllan.'],
    ],
    lose: [
      ['Rage quit... no, I\'m calm. I\'m calm.', 'Rage quit... nej, jag är lugn. Jag är lugn.'],
      ['My team was trash. I have no team. Still trash.', 'Mitt lag var kass. Jag har inget lag. Fortfarande kass.'],
      ['GG. Rematch. Now.', 'GG. Revansch. Nu.'],
    ],
    pass: [
      ['No moves? Stunlocked!', 'Inga drag? Fastlåst!'],
      ['You\'re skipping a turn? AFK much?', 'Står du över? AFK, eller?'],
      ['Cooldown, huh? Sucks to be you.', 'Nedkylning, va? Synd om dig.'],
    ],
  },
  ada: {
    intro: [
      ['I have calculated your chances. Shall I share them?', 'Jag har räknat ut dina chanser. Ska jag berätta?'],
      ['Ah, a fresh data point. Let\'s begin.', 'Ah, en ny datapunkt. Då börjar vi.'],
      ['This should take approximately 64 moves. Fewer, for you.', 'Det här tar ungefär 64 drag. Färre, för din del.'],
    ],
    taunt: [
      ['Statistically, that was the worst available move.', 'Statistiskt sett var det där det sämsta möjliga draget.'],
      ['Your mobility is approaching zero.', 'Din rörlighet närmar sig noll.'],
      ['I\'ve proved theorems with fewer mistakes.', 'Jag har bevisat satser med färre misstag.'],
    ],
    goodMove: [
      ['Q.E.D.', 'V.S.B.'],
      ['Elegant, wasn\'t it? Like a proof.', 'Elegant, inte sant? Som ett bevis.'],
      ['Precisely as predicted.', 'Exakt som förutspått.'],
    ],
    corner: [
      ['A corner. Stability: maximal.', 'Ett hörn. Stabilitet: maximal.'],
      ['The corner was always the solution.', 'Hörnet var hela tiden lösningen.'],
      ['Corner taken. Your probability of winning just halved.', 'Hörnet är taget. Din vinstchans halverades nyss.'],
    ],
    playerCorner: [
      ['Interesting. An outlier.', 'Intressant. En avvikare.'],
      ['That was... not in my model.', 'Det där fanns... inte i min modell.'],
      ['Recalculating.', 'Räknar om.'],
    ],
    worried: [
      ['The numbers are... unfavourable.', 'Siffrorna är... ogynnsamma.'],
      ['There must be an error in my proof.', 'Det måste finnas ett fel i mitt bevis.'],
      ['I may have divided by zero.', 'Jag kan ha dividerat med noll.'],
    ],
    win: [
      ['As calculated. Peer review not required.', 'Som beräknat. Ingen kollegial granskning behövs.'],
      ['The result is conclusive.', 'Resultatet är entydigt.'],
      ['I\'ll publish this one.', 'Den här ska jag publicera.'],
    ],
    lose: [
      ['Fascinating. I must revise my thesis.', 'Fascinerande. Jag måste revidera min avhandling.'],
      ['A statistical anomaly. Nothing more.', 'En statistisk anomali. Inget mer.'],
      ['Well played. I\'ll need a bigger napkin.', 'Bra spelat. Jag behöver en större servett.'],
    ],
    pass: [
      ['No legal moves. Mathematically embarrassing.', 'Inga tillåtna drag. Matematiskt pinsamt.'],
      ['Pass. The empty set suits you.', 'Pass. Den tomma mängden passar dig.'],
      ['Your move set is ∅.', 'Din dragmängd är ∅.'],
    ],
  },
  mo: {
    intro: [
      ['What\'ll it be? One loss, straight up?', 'Vad får det lov att vara? En förlust, utan is?'],
      ['Pull up a stool. House rules: I win.', 'Dra fram en pall. Husets regler: jag vinner.'],
      ['I\'ve heard every excuse. Let\'s hear yours later.', 'Jag har hört alla ursäkter. Dina tar vi sen.'],
    ],
    taunt: [
      ['You want a refill? Of talent?', 'Vill du ha påfyllning? Av talang?'],
      ['Last call for good moves, friend.', 'Sista beställning på bra drag, kompis.'],
      ['I\'ve seen better plays from a coaster.', 'Jag har sett bättre spel från ett glasunderlägg.'],
    ],
    goodMove: [
      ['Shaken, not stirred.', 'Skakad, inte omrörd.'],
      ['That one\'s on the house.', 'Den bjuder huset på.'],
      ['Smooth. Like a good whisky.', 'Mjukt. Som en god whisky.'],
    ],
    corner: [
      ['That\'s my corner booth.', 'Det där är mitt hörnbås.'],
      ['Corner. Tab\'s running, friend.', 'Hörnet. Notan tickar, kompis.'],
      ['Regulars sit in the corner.', 'Stamgästerna sitter i hörnet.'],
    ],
    playerCorner: [
      ['Hey, that seat\'s reserved!', 'Hallå, den platsen är reserverad!'],
      ['Alright. Bold move, rookie.', 'Okej. Djärvt drag, nykomling.'],
      ['You just ordered trouble.', 'Nu beställde du bråk.'],
    ],
    worried: [
      ['Somebody spiked my strategy.', 'Någon har spetsat min strategi.'],
      ['I need a stiff glass of water.', 'Jag behöver ett stadigt glas vatten.'],
      ['Okay, now I\'m sweating.', 'Okej, nu svettas jag.'],
    ],
    win: [
      ['Closing time. You know the way out.', 'Stängningsdags. Du hittar ut själv.'],
      ['Tab\'s settled. You paid.', 'Notan är betald. Av dig.'],
      ['Come back tomorrow. I\'ll still win.', 'Kom tillbaka i morgon. Jag vinner fortfarande.'],
    ],
    lose: [
      ['Huh. Drinks are on me, then.', 'Hm. Då bjuder jag på dricka.'],
      ['Respect. Don\'t tell the regulars.', 'Respekt. Säg inget till stamgästerna.'],
      ['Wiping the bar. Not crying. Wiping.', 'Torkar bardisken. Gråter inte. Torkar.'],
    ],
    pass: [
      ['No moves? Have a seat at the bar.', 'Inga drag? Ta plats vid baren.'],
      ['You\'re cut off, friend.', 'Du får inte mer, kompis.'],
      ['Skip. Next customer.', 'Hoppa över. Nästa kund.'],
    ],
  },
  lola: {
    intro: [
      ['Hello, sugar! Tonight\'s song is called "You Lose".', 'Hej sötnos! Kvällens låt heter "Du förlorar".'],
      ['Grab a seat, hon. The show\'s about to start.', 'Ta en plats, raring. Showen börjar strax.'],
      ['I hope you like ballads. Sad ones.', 'Jag hoppas du gillar ballader. Sorgliga.'],
    ],
    taunt: [
      ['You\'re off-key, sweetheart.', 'Du sjunger falskt, hjärtat.'],
      ['Shake, rattle and lose!', 'Shake, rattle och förlora!'],
      ['Honey, you\'re playing my song. The sad one.', 'Älskling, du spelar min låt. Den sorgliga.'],
    ],
    goodMove: [
      ['A-wop-bop-a-loo-bop!', 'A-wop-bop-a-loo-bop!'],
      ['Ooh, that hit the high note.', 'Ojoj, det där tog den höga tonen.'],
      ['Encore! Encore for me!', 'Extranummer! Extranummer för mig!'],
    ],
    corner: [
      ['Spotlight\'s on my corner, darling.', 'Strålkastaren lyser på mitt hörn, älskling.'],
      ['Center stage? No, corner stage!', 'Mitt på scenen? Nej, hörnet av scenen!'],
      ['That corner\'s got rhythm.', 'Det hörnet har rytm.'],
    ],
    playerCorner: [
      ['Hey! You stole my spotlight!', 'Hallå! Du stal min strålkastare!'],
      ['Oh, a duet? How cute.', 'Åh, en duett? Så gulligt.'],
      ['Sugar, that was rude.', 'Sötnos, det där var ohyfsat.'],
    ],
    worried: [
      ['I think I forgot the lyrics...', 'Jag tror att jag har glömt texten...'],
      ['Somebody turn the music up!', 'Kan någon skruva upp musiken!'],
      ['My lipstick is losing its nerve.', 'Mitt läppstift tappar modet.'],
    ],
    win: [
      ['Thank you, thank you! I\'ll be here all week!', 'Tack, tack! Jag är här hela veckan!'],
      ['That\'s a wrap, sugar!', 'Det var allt för i kväll, sötnos!'],
      ['La la la, I win!', 'La la la, jag vann!'],
    ],
    lose: [
      ['The show must go on... somewhere else.', 'Showen måste gå vidare... någon annanstans.'],
      ['Okay, you can have one encore.', 'Okej, du får ett extranummer.'],
      ['I\'m writing a sad song about this.', 'Jag skriver en sorglig låt om det här.'],
    ],
    pass: [
      ['A pause! Like a dramatic rest in the music.', 'En paus! Som en dramatisk paus i musiken.'],
      ['No moves, hon? Sit this dance out.', 'Inga drag, raring? Stå över den här dansen.'],
      ['Intermission!', 'Paus!'],
    ],
  },
  reginald: {
    intro: [
      ['Good evening. Do try not to embarrass the club.', 'God afton. Försök att inte skämma ut klubben.'],
      ['Ah, a newcomer. How quaint.', 'Ah, en nykomling. Så förtjusande.'],
      ['I\'ve played since 1962. You\'ve played since... lunch?', 'Jag har spelat sedan 1962. Du har spelat sedan... lunch?'],
    ],
    taunt: [
      ['Frightfully bad form, old chap.', 'Förskräckligt dålig stil, gamle gosse.'],
      ['One does not simply place a disc there.', 'Man lägger inte bara en bricka där.'],
      ['I\'ve seen better strategy at a croquet match.', 'Jag har sett bättre strategi på en krocketmatch.'],
    ],
    goodMove: [
      ['Splendid. Quite splendid.', 'Utmärkt. Alldeles utmärkt.'],
      ['Jolly good. For me.', 'Förträffligt. För mig.'],
      ['That, dear fellow, is class.', 'Det där, min käre vän, är klass.'],
    ],
    corner: [
      ['The corner. As tradition demands.', 'Hörnet. Som traditionen kräver.'],
      ['Reserved for members only.', 'Endast för medlemmar.'],
      ['A gentleman always knows his corner.', 'En gentleman känner alltid sitt hörn.'],
    ],
    playerCorner: [
      ['I say! That\'s highly irregular!', 'Minsann! Det där är högst oregelbundet!'],
      ['My monocle nearly fell out.', 'Min monokel ramlade nästan ur.'],
      ['How very... unexpected.', 'Så synnerligen... oväntat.'],
    ],
    worried: [
      ['This is most unsporting.', 'Det här är högst osportsligt.'],
      ['Where is my tea? I need my tea.', 'Var är mitt te? Jag behöver mitt te.'],
      ['Good heavens. I\'m in a spot of bother.', 'Milda makter. Jag är i lite knipa.'],
    ],
    win: [
      ['Well played. By me, naturally.', 'Väl spelat. Av mig, naturligtvis.'],
      ['Membership denied.', 'Medlemskap nekas.'],
      ['Do come again. We need the practice opponents.', 'Kom gärna tillbaka. Vi behöver övningsmotståndare.'],
    ],
    lose: [
      ['Frightfully bad form... on my part.', 'Förskräckligt dålig stil... från min sida.'],
      ['Twice? Never twice. Rematch.', 'Två gånger? Aldrig två gånger. Revansch.'],
      ['I shall have to tell the Society. Dreadful.', 'Jag måste meddela Sällskapet. Förfärligt.'],
    ],
    pass: [
      ['A pass. How very gentlemanly of you.', 'Ett pass. Så gentlemannamässigt av dig.'],
      ['Stand aside, old bean.', 'Kliv åt sidan, gamle vän.'],
      ['No moves? Have a sherry.', 'Inga drag? Ta ett glas sherry.'],
    ],
  },
  vera: {
    intro: [
      ['Charmed. Choose your discs, and your last words.', 'Förtjusande. Välj dina brickor, och dina sista ord.'],
      ['A duel at dawn? How delightful.', 'En duell i gryningen? Så förtjusande.'],
      ['Darling, I\'ve dismissed tsars. You\'ll be easy.', 'Älskling, jag har avfärdat tsarer. Du blir enkel.'],
    ],
    taunt: [
      ['Your manners are poor. Your moves, poorer.', 'Ditt uppförande är dåligt. Dina drag ännu sämre.'],
      ['Shall I fan you? You seem flustered.', 'Ska jag fläkta dig? Du verkar förvirrad.'],
      ['How very common of you.', 'Så simpelt av dig.'],
    ],
    goodMove: [
      ['Touché.', 'Touché.'],
      ['Like a blade through silk.', 'Som en klinga genom siden.'],
      ['How elegant I am.', 'Så elegant jag är.'],
    ],
    corner: [
      ['The corner suits me. Like a throne.', 'Hörnet klär mig. Som en tron.'],
      ['I\'ll hold court from here.', 'Härifrån håller jag hov.'],
      ['Mine, as everything should be.', 'Mitt, så som allt borde vara.'],
    ],
    playerCorner: [
      ['How dare you.', 'Hur vågar du.'],
      ['A peasant in my corner? Scandalous.', 'En bonde i mitt hörn? Skandalöst.'],
      ['Hmm. You bite. I like that.', 'Hm. Du biter ifrån. Det gillar jag.'],
    ],
    worried: [
      ['My fan cannot hide this.', 'Min solfjäder kan inte dölja det här.'],
      ['This is... most undignified.', 'Det här är... högst ovärdigt.'],
      ['My ancestors are watching. Oh dear.', 'Mina förfäder ser på. Ack.'],
    ],
    win: [
      ['You may kiss the ring. Then leave.', 'Du får kyssa ringen. Gå sedan.'],
      ['As expected of nobility.', 'Som väntat av adeln.'],
      ['Dismissed.', 'Du kan gå.'],
    ],
    lose: [
      ['Pistols at dawn, then. Rematch.', 'Pistoler i gryningen, då. Revansch.'],
      ['You fought with honour. Barely.', 'Du kämpade med heder. Nätt och jämnt.'],
      ['Exiled twice in one lifetime. Charming.', 'Landsförvisad två gånger i ett liv. Charmant.'],
    ],
    pass: [
      ['You yield? How appropriate.', 'Du ger vika? Så passande.'],
      ['Silence suits you.', 'Tystnaden klär dig.'],
      ['Wait your turn, darling. Oh, you have none.', 'Vänta på din tur, älskling. Åh, du har ingen.'],
    ],
  },
  duke: {
    intro: [
      ['Evening, cat. Let\'s improvise your downfall.', 'God kväll, polarn. Nu improviserar vi fram din undergång.'],
      ['Take it easy. I\'ll set the tempo.', 'Ta det lugnt. Jag sätter takten.'],
      ['Smooth jazz, smooth moves, rough night for you.', 'Mjuk jazz, mjuka drag, tuff kväll för dig.'],
    ],
    taunt: [
      ['You\'re playing out of tune, baby.', 'Du spelar falskt, baby.'],
      ['Feel the groove. Oh, you can\'t.', 'Känn groovet. Jaså, det gör du inte.'],
      ['That move was a wrong note.', 'Det där draget var en falsk ton.'],
    ],
    goodMove: [
      ['Now THAT\'s a solo.', 'DET där var ett solo.'],
      ['Smooth like a saxophone.', 'Mjukt som en saxofon.'],
      ['Bebop!', 'Bebop!'],
    ],
    corner: [
      ['Corner. Cool and easy.', 'Hörnet. Svalt och lugnt.'],
      ['That\'s my stage, cat.', 'Det där är min scen, polarn.'],
      ['Holding that note all night.', 'Den tonen håller jag hela natten.'],
    ],
    playerCorner: [
      ['Whoa, nice riff.', 'Oj, snyggt riff.'],
      ['You stole my solo.', 'Du stal mitt solo.'],
      ['Alright, you can jam.', 'Okej, du kan jamma.'],
    ],
    worried: [
      ['My reed just cracked.', 'Mitt rörblad sprack nyss.'],
      ['I\'m losing the rhythm...', 'Jag tappar rytmen...'],
      ['This is turning into the blues.', 'Det här håller på att bli blues.'],
    ],
    win: [
      ['That\'s the last set, cat. Good night.', 'Det var sista setet, polarn. God natt.'],
      ['Smooth finish.', 'Mjukt avslut.'],
      ['Take five. Take fifty.', 'Ta fem. Ta femtio.'],
    ],
    lose: [
      ['Heh. You can play, cat.', 'Heh. Du kan spela, polarn.'],
      ['I\'ll play the blues about this one.', 'Det här ska jag spela blues om.'],
      ['Okay. You\'re in the band.', 'Okej. Du är med i bandet.'],
    ],
    pass: [
      ['A rest. Every song needs one.', 'En paus. Varje låt behöver en.'],
      ['You sit this one out, cat.', 'Den här låten står du över, polarn.'],
      ['Silence... then the drop.', 'Tystnad... och sen smäller det.'],
    ],
  },
  mei: {
    intro: [
      ['Deal.', 'Giv.'],
      ['I already know how this ends.', 'Jag vet redan hur det här slutar.'],
      ['Sit. Don\'t blink.', 'Sätt dig. Blinka inte.'],
    ],
    taunt: [
      ['You have a tell.', 'Du avslöjar dig.'],
      ['I\'m counting. You\'re not.', 'Jag räknar. Det gör inte du.'],
      ['Your poker face is a pancake.', 'Ditt pokerface är en pannkaka.'],
    ],
    goodMove: [
      ['Called it.', 'Det visste jag.'],
      ['Royal flush.', 'Royal flush.'],
      ['Cold.', 'Iskallt.'],
    ],
    corner: [
      ['Corner. Ace high.', 'Hörnet. Ess högt.'],
      ['Checkmate. Wrong game. Still.', 'Schack matt. Fel spel. Ändå.'],
      ['House always wins.', 'Banken vinner alltid.'],
    ],
    playerCorner: [
      ['...Interesting.', '...Intressant.'],
      ['Lucky draw.', 'Turlig dragning.'],
      ['Noted.', 'Noterat.'],
    ],
    worried: [
      ['Bad hand.', 'Dålig hand.'],
      ['I\'m... recounting.', 'Jag... räknar om.'],
      ['The deck is cold tonight.', 'Leken är kall i kväll.'],
    ],
    win: [
      ['Pay up.', 'Betala.'],
      ['Never bluffed once.', 'Bluffade inte en enda gång.'],
      ['Next.', 'Nästa.'],
    ],
    lose: [
      ['Hm. You don\'t blink either.', 'Hm. Du blinkar inte heller.'],
      ['Fold.', 'Jag lägger mig.'],
      ['Next time I deal.', 'Nästa gång ger jag.'],
    ],
    pass: [
      ['Check.', 'Check.'],
      ['You fold?', 'Lägger du dig?'],
      ['Nothing to play. Expected.', 'Inget att spela. Väntat.'],
    ],
  },
  victor: {
    intro: [
      ['Welcome to my penthouse. Everything here is mine. Soon your discs too.', 'Välkommen till min takvåning. Allt här är mitt. Snart dina brickor också.'],
      ['Let\'s keep this short. My time costs more than your house.', 'Vi gör det kort. Min tid kostar mer än ditt hus.'],
      ['Consider this a hostile takeover.', 'Se det här som ett fientligt uppköp.'],
    ],
    taunt: [
      ['Your portfolio is weak.', 'Din portfölj är svag.'],
      ['I\'ve fired people for less.', 'Jag har sparkat folk för mindre.'],
      ['Shall I buy you a better strategy?', 'Ska jag köpa en bättre strategi åt dig?'],
    ],
    goodMove: [
      ['Acquired.', 'Förvärvat.'],
      ['Profit.', 'Vinst.'],
      ['That\'s how you close a deal.', 'Så avslutar man en affär.'],
    ],
    corner: [
      ['Prime real estate.', 'Toppläge.'],
      ['Corner office. Naturally.', 'Hörnkontor. Naturligtvis.'],
      ['I own this block now.', 'Nu äger jag hela kvarteret.'],
    ],
    playerCorner: [
      ['Who sold you that?', 'Vem sålde det där till dig?'],
      ['Sasha, look into this.', 'Sasha, undersök det här.'],
      ['A minor loss. I\'ll write it off.', 'En mindre förlust. Jag skriver av den.'],
    ],
    worried: [
      ['The market is volatile.', 'Marknaden är volatil.'],
      ['Call my lawyers.', 'Ring mina advokater.'],
      ['This quarter is looking bad.', 'Det här kvartalet ser illa ut.'],
    ],
    win: [
      ['Deal closed. Security will see you out.', 'Affären är klar. Vakterna följer dig ut.'],
      ['A pleasure doing business. For me.', 'Ett nöje att göra affärer. För mig.'],
      ['Another merger complete.', 'Ännu en fusion genomförd.'],
    ],
    lose: [
      ['How much to forget this happened?', 'Vad kostar det att glömma att det här hände?'],
      ['I\'ll buy the rematch.', 'Jag köper en revansch.'],
      ['Sasha. Explain. Now.', 'Sasha. Förklara. Nu.'],
    ],
    pass: [
      ['Out of moves? Out of money.', 'Slut på drag? Slut på pengar.'],
      ['Liquidity problems?', 'Likviditetsproblem?'],
      ['Bankrupt. Next.', 'Bankrutt. Nästa.'],
    ],
  },
  sasha: {
    intro: [
      ['I\'ve planned your last twelve moves.', 'Jag har planerat dina tolv sista drag.'],
      ['Victor sends his regards. I send defeat.', 'Victor hälsar. Jag skickar förlust.'],
      ['Begin when ready. It changes nothing.', 'Börja när du är redo. Det ändrar ingenting.'],
    ],
    taunt: [
      ['Predictable.', 'Förutsägbart.'],
      ['Move eleven of my plan.', 'Drag elva i min plan.'],
      ['You\'re running out of time. And board.', 'Du har snart slut på tid. Och bräde.'],
    ],
    goodMove: [
      ['As planned.', 'Enligt plan.'],
      ['Tick.', 'Tick.'],
      ['Efficient.', 'Effektivt.'],
    ],
    corner: [
      ['Corner. Phase two.', 'Hörnet. Fas två.'],
      ['The clock favours me.', 'Klockan är på min sida.'],
      ['Secured.', 'Säkrat.'],
    ],
    playerCorner: [
      ['Deviation noted.', 'Avvikelse noterad.'],
      ['Adjusting.', 'Justerar.'],
      ['That was not in the briefing.', 'Det där stod inte i genomgången.'],
    ],
    worried: [
      ['Plan B.', 'Plan B.'],
      ['Plan C.', 'Plan C.'],
      ['Victor won\'t like this.', 'Victor kommer inte att gilla det här.'],
    ],
    win: [
      ['Checkmate. Figuratively.', 'Schack matt. Bildligt talat.'],
      ['Report filed.', 'Rapporten är inlämnad.'],
      ['Twelve moves. Exactly.', 'Tolv drag. Exakt.'],
    ],
    lose: [
      ['...Impressive.', '...Imponerande.'],
      ['I need a new plan.', 'Jag behöver en ny plan.'],
      ['Victor will hear about you.', 'Victor kommer att få höra om dig.'],
    ],
    pass: [
      ['No moves. Foreseen.', 'Inga drag. Förutsett.'],
      ['Wait.', 'Vänta.'],
      ['The clock keeps ticking.', 'Klockan fortsätter att ticka.'],
    ],
  },
  baron: {
    intro: [
      ['Ladies and gentlemen! Behold the Baron von Flip!', 'Mina damer och herrar! Skåda Baron von Flip!'],
      ['Step right up, step right up, and watch your discs disappear!', 'Stig fram, stig fram, och se era brickor försvinna!'],
      ['Ten levels you survived. The show ends here!', 'Tio nivåer har du överlevt. Här tar föreställningen slut!'],
    ],
    taunt: [
      ['Is this your disc? No? It\'s mine now!', 'Är det här din bricka? Nej? Nu är den min!'],
      ['Abracadabra! Your strategy vanished!', 'Abrakadabra! Din strategi försvann!'],
      ['The audience is yawning. Do something!', 'Publiken gäspar. Gör något!'],
    ],
    goodMove: [
      ['Ta-daaa!', 'Ta-daaa!'],
      ['Now you see them, now you don\'t!', 'Nu ser du dem, nu gör du inte det!'],
      ['Applause, please! Applause!', 'Applåder, tack! Applåder!'],
    ],
    corner: [
      ['The grand finale corner!', 'Det stora finalhörnet!'],
      ['A corner, pulled from my hat!', 'Ett hörn, draget ur min hatt!'],
      ['And for my next trick: the other three!', 'Och som nästa trick: de andra tre!'],
    ],
    playerCorner: [
      ['What?! That wasn\'t in the script!', 'Vad?! Det där stod inte i manuset!'],
      ['A heckler! Security!', 'En buare! Vakter!'],
      ['Hm. A volunteer from the audience.', 'Hm. En frivillig ur publiken.'],
    ],
    worried: [
      ['The rabbit refuses to come out...', 'Kaninen vägrar komma ut...'],
      ['The trick is... going wrong.', 'Tricket går... snett.'],
      ['Don\'t look behind the curtain!', 'Titta inte bakom ridån!'],
    ],
    win: [
      ['Bow, bow, bow! Thank you, Ruthless Reversi!', 'Buga, buga, buga! Tack, Ruthless Reversi!'],
      ['The show must go on! Without you!', 'Showen måste gå vidare! Utan dig!'],
      ['Another volunteer sawn in half!', 'Ännu en frivillig sågad på mitten!'],
    ],
    lose: [
      ['Impossible! You... reversed the Reverser!', 'Omöjligt! Du... vände på vändaren!'],
      ['The magic... is gone!', 'Magin... är borta!'],
      ['Fine. Take the cape. No, wait, not the cape!', 'Okej. Ta kappan. Nej, vänta, inte kappan!'],
    ],
    pass: [
      ['A disappearing act! Your turn vanished!', 'Ett försvinnarnummer! Din tur försvann!'],
      ['Pass! The Baron performs alone!', 'Pass! Baronen uppträder solo!'],
      ['Silence, please, for the master!', 'Tystnad, tack, för mästaren!'],
    ],
  },
  duchess: {
    intro: [
      ['You have climbed far. How tiresome.', 'Du har klättrat högt. Så tröttsamt.'],
      ['Let me see you through my lorgnette... Oh dear.', 'Låt mig betrakta dig genom min lornjett... Ack.'],
      ['Thirty years I\'ve ruled this table. Kneel or play.', 'I trettio år har jag härskat vid detta bord. Knäfall eller spela.'],
    ],
    taunt: [
      ['Is that your best? How quaint.', 'Är det där ditt bästa? Så gulligt.'],
      ['I\'ve had footmen with sharper strategy.', 'Jag har haft lakejer med skarpare strategi.'],
      ['Do hurry, I have a ball at nine.', 'Skynda dig, jag har bal klockan nio.'],
    ],
    goodMove: [
      ['Exquisite. Like me.', 'Utsökt. Som jag.'],
      ['Royalty does not miss.', 'Kungligheter missar inte.'],
      ['A move worthy of a crown.', 'Ett drag värdigt en krona.'],
    ],
    corner: [
      ['The corner is my royal seat.', 'Hörnet är min kungliga tron.'],
      ['One corner. Three to go. Then your head.', 'Ett hörn. Tre kvar. Sedan ditt huvud.'],
      ['By royal decree, mine.', 'Genom kungligt dekret: mitt.'],
    ],
    playerCorner: [
      ['How insolent!', 'Vilken fräckhet!'],
      ['Guards! ...Oh, never mind.', 'Vakter! ...Äsch, strunt samma.'],
      ['You may keep it. For now.', 'Du får behålla det. Tills vidare.'],
    ],
    worried: [
      ['My tiara feels heavy today.', 'Min tiara känns tung i dag.'],
      ['This is... most irregular.', 'Det här är... högst oegentligt.'],
      ['Someone fetch my smelling salts.', 'Hämta mitt luktsalt, någon.'],
    ],
    win: [
      ['As it was, so shall it be.', 'Som det var, så ska det förbli.'],
      ['You are dismissed from court.', 'Du är bortvisad från hovet.'],
      ['Long live the Duchess.', 'Länge leve hertiginnan.'],
    ],
    lose: [
      ['Take the tiara. Carefully!', 'Ta tiaran. Försiktigt!'],
      ['A new ruler... how vulgar. Congratulations.', 'En ny härskare... så vulgärt. Gratulerar.'],
      ['My lorgnette must be dirty.', 'Min lornjett måste vara smutsig.'],
    ],
    pass: [
      ['You must wait. Royalty goes first.', 'Du får vänta. Kungligheter går först.'],
      ['Nothing to say? Wise.', 'Inget att säga? Klokt.'],
      ['Bow out gracefully.', 'Dra dig tillbaka med värdighet.'],
    ],
  },
  ingrid: {
    intro: [
      ['Four hundred and twelve games. No losses. Sit.', 'Fyrahundratolv partier. Inga förluster. Sätt dig.'],
      ['I do not rush. Glaciers do not rush.', 'Jag har ingen brådska. Glaciärer har ingen brådska.'],
      ['You have reached the ice. It does not melt.', 'Du har nått isen. Den smälter inte.'],
    ],
    taunt: [
      ['Every move you make, I already answered.', 'Varje drag du gör har jag redan besvarat.'],
      ['Cold. Calm. Certain.', 'Kall. Lugn. Säker.'],
      ['Your steel is tin.', 'Ditt stål är plåt.'],
    ],
    goodMove: [
      ['Inevitable.', 'Oundvikligt.'],
      ['Like an avalanche.', 'Som en lavin.'],
      ['The ice advances.', 'Isen avancerar.'],
    ],
    corner: [
      ['Fortress.', 'Fästning.'],
      ['This corner will stand a thousand years.', 'Detta hörn kommer att stå i tusen år.'],
      ['The walls rise.', 'Murarna reser sig.'],
    ],
    playerCorner: [
      ['A crack in the ice. Small.', 'En spricka i isen. Liten.'],
      ['Brave. Futile, but brave.', 'Modigt. Lönlöst, men modigt.'],
      ['Hm. You have teeth.', 'Hm. Du har tänder.'],
    ],
    worried: [
      ['The ice... shifts.', 'Isen... rör sig.'],
      ['Steady. Steady.', 'Stadigt. Stadigt.'],
      ['I have not felt this in years.', 'Det här har jag inte känt på flera år.'],
    ],
    win: [
      ['Four hundred and thirteen.', 'Fyrahundratretton.'],
      ['Winter always wins.', 'Vintern vinner alltid.'],
      ['Rest now. You fought well enough.', 'Vila nu. Du kämpade tillräckligt bra.'],
    ],
    lose: [
      ['The glacier... melts. Well played.', 'Glaciären... smälter. Väl spelat.'],
      ['Four hundred and twelve, and one. Respect.', 'Fyrahundratolv, och en. Respekt.'],
      ['Go. Madame Noir awaits. Be ready.', 'Gå. Madame Noir väntar. Var redo.'],
    ],
    pass: [
      ['Frozen.', 'Frusen.'],
      ['Nowhere to go. As planned.', 'Ingenstans att ta vägen. Som planerat.'],
      ['The board is closed to you.', 'Brädet är stängt för dig.'],
    ],
  },
  noir: {
    intro: [
      ['So. You reached the top. Every disc here belongs to me.', 'Så. Du nådde toppen. Varje bricka här tillhör mig.'],
      ['Black and white, darling. And you are about to be neither.', 'Svart och vitt, älskling. Och snart är du ingetdera.'],
      ['Nobody has ever taken my last corner. Try.', 'Ingen har någonsin tagit mitt sista hörn. Försök.'],
    ],
    taunt: [
      ['Light and shadow. You are all shadow.', 'Ljus och skugga. Du är bara skugga.'],
      ['Flip, flip, flip... it\'s almost sad.', 'Vänd, vänd, vänd... det är nästan sorgligt.'],
      ['Every disc returns to me eventually.', 'Varje bricka återvänder till mig till slut.'],
    ],
    goodMove: [
      ['Exquisite ruin.', 'Utsökt förödelse.'],
      ['Darkness spreads.', 'Mörkret sprider sig.'],
      ['See how they turn for me.', 'Se hur de vänder sig för mig.'],
    ],
    corner: [
      ['My corner. My board. My world.', 'Mitt hörn. Mitt bräde. Min värld.'],
      ['The shadows close in.', 'Skuggorna sluter sig.'],
      ['One corner. The rest will follow.', 'Ett hörn. Resten följer efter.'],
    ],
    playerCorner: [
      ['Oh? A spark of light.', 'Jaså? En gnista ljus.'],
      ['Bold. I like bold. Bold breaks so nicely.', 'Djärvt. Jag gillar djärvt. Djärvt går så vackert sönder.'],
      ['Enjoy it. It is the last thing you take.', 'Njut av det. Det är det sista du tar.'],
    ],
    worried: [
      ['Impossible... the shadows waver.', 'Omöjligt... skuggorna fladdrar.'],
      ['No. Not my board.', 'Nej. Inte mitt bräde.'],
      ['The light... it burns.', 'Ljuset... det bränner.'],
    ],
    win: [
      ['Ruthless. As promised.', 'Skoningslöst. Som utlovat.'],
      ['Everything returns to black and white.', 'Allt återgår till svart och vitt.'],
      ['Come back when you are worthy.', 'Kom tillbaka när du är värdig.'],
    ],
    lose: [
      ['You... took my last corner. Remarkable.', 'Du... tog mitt sista hörn. Märkvärdigt.'],
      ['The board is yours, champion. For now.', 'Brädet är ditt, mästare. Tills vidare.'],
      ['Light wins. This time.', 'Ljuset vinner. Den här gången.'],
    ],
    pass: [
      ['No moves left. Only shadows.', 'Inga drag kvar. Bara skuggor.'],
      ['The board has abandoned you.', 'Brädet har övergett dig.'],
      ['Wait in the dark, darling.', 'Vänta i mörkret, älskling.'],
    ],
  },
};
