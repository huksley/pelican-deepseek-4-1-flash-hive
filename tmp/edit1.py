import re
p='hivesrc/bicycle.svg'
s=open(p).read()

# ---------- 1. cockpit: quill must actually reach the stem ----------
old_q = s[s.index('<g id="bike-bar">'):s.index('<!-- stem: a short clamp stack')]
new_q = '''<g id="bike-bar">
<!-- frame-side cockpit: quill rises out of the headset (top of the head tube + headset cup at ~702,566),
     a threaded look with a black spacer at the headset, then a tall chrome neck (the sit-up stem riser)
     that bends forward into the stem clamp at (736,428) -->
<path d="M701.6 569L706.4 556" stroke="#2a2a31" stroke-width="8.4" stroke-linecap="round"/>
<path d="M701.6 569L706.4 556" stroke="#4b4b56" stroke-width="5.2" stroke-linecap="round"/>
<path d="M702.9 568.6L707.7 555.6" stroke="#f4f7fa" stroke-width="1.0" stroke-linecap="round" opacity="0.65"/>
<!-- black spacer stack above the headset -->
<g transform="rotate(-18.5 705.6 560)">
  <rect x="699.6" y="557.6" width="12.4" height="4.6" rx="1.8" fill="#2a2a31" stroke="#17171c" stroke-width="0.8"/>
</g>
<!-- chrome quill / riser: from the spacer up to the stem clamp -->
<path d="M706.4 556C707.4 546 708.6 534 711.4 522C713.4 514 717.6 506 722 498C726 490 729 478 732.4 466C734.4 458.6 735.6 450 736.2 440" fill="none" stroke="#57636f" stroke-width="8.0" stroke-linecap="round"/>
<path d="M706.4 556C707.4 546 708.6 534 711.4 522C713.4 514 717.6 506 722 498C726 490 729 478 732.4 466C734.4 458.6 735.6 450 736.2 440" fill="none" stroke="url(#bike-chromeGrad)" stroke-width="5.2" stroke-linecap="round"/>
<path d="M704.6 553C705.6 544 706.9 534 709.4 523C711.4 515 715.4 507 719.6 499C723.4 491 726.9 480 730.2 468" fill="none" stroke="#f4f7fa" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/>
<!-- expander bolt on top of the quill -->
<circle cx="708" cy="551.6" r="2.6" fill="#cfd6dd" stroke="#57636f" stroke-width="0.9"/>
<path d="M707 551.4L709 551.8" stroke="#57636f" stroke-width="0.8"/>
'''
s = s.replace(old_q, new_q)

# stem: the stem body clamp is the same; leave.
open(p,'w').write(s)
