p='hivesrc/bicycle.svg'
s=open(p).read()

# ---------- fender front: drop the stray stay that cut across the wheel to (841,763) ----------
a=s.index('<g id="bike-fender-front">'); b=s.index('</g>', a)+4
blk=s[a:b]
assert '841 763' in blk
blk=blk[:blk.index('<!-- fender stay')] + '''<!-- fender stay: a slim strut from the fork crown bolt down to the fender's leading edge, hugging the tyre -->
<path d="M712.4 616C716.6 602 723 589.6 731.6 579.4" fill="none" stroke="#57636f" stroke-width="3.0" stroke-linecap="round"/>
<path d="M712.4 616C716.6 602 723 589.6 731.6 579.4" fill="none" stroke="#cfd6dd" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="731.6" cy="579.4" r="2.4" fill="#8a96a3" stroke="#57636f" stroke-width="0.8"/>
''' + '</g>'
s=s[:a]+blk+s[b:]

# ---------- fork: drop the faded inner blade line that floated between the blades ----------
bad='<path d="M715 618.5L772 656.5" stroke="#8a96a3" stroke-width="3.6" stroke-linecap="round" opacity="0.55"/>\n'
assert bad in s; s=s.replace(bad,'')

# ---------- brake: cable comes from the basket bracket above, down to the hanger under the crown ----------
a=s.index('<g id="bike-brake-front">'); b=s.index('</g>', a)+4
blk=s[a:b]
old_cal=blk[blk.index('<!-- brake caliper'):]
new_cal='''<!-- brake caliper: two centre-pull arms from the hanger bolt under the crown out to the rim track, pads on the rim -->
<path d="M716.6 572.6C716.4 588 724 600 736.6 606C752 613 768 612 780.4 606" fill="none" stroke="#57636f" stroke-width="3.2" stroke-linecap="round"/>
<path d="M716.6 572.6C716.4 588 724 600 736.6 606C752 613 768 612 780.4 606" fill="none" stroke="#cfd6dd" stroke-width="1.6" stroke-linecap="round"/>
<path d="M716.6 572.6C722 580 736.6 596.4 752.6 602.6C762 606 770 605.4 777 601.4" fill="none" stroke="#57636f" stroke-width="2.6" stroke-linecap="round"/>
<path d="M716.6 572.6C722 580 736.6 596.4 752.6 602.6C762 606 770 605.4 777 601.4" fill="none" stroke="#8a96a3" stroke-width="1.2" stroke-linecap="round"/>
<rect x="782.6" y="600.6" width="6.4" height="7.8" rx="1.4" fill="#26262c" transform="rotate(70 785.8 604.5)"/>
<rect x="782.6" y="597.2" width="6.4" height="7.8" rx="1.4" fill="#26262c" transform="rotate(70 785.8 601.1)"/>
<circle cx="716.6" cy="572.6" r="3.6" fill="url(#bike-chromeGrad)" stroke="#57636f" stroke-width="1.1"/>
<circle cx="716.6" cy="572.6" r="1.3" fill="#57636f"/>
<!-- barrel adjuster on the hanger -->
<rect x="713.8" y="562.4" width="5.6" height="6.4" rx="1.2" fill="#cfd6dd" stroke="#57636f" stroke-width="0.8"/>
'''
blk=blk.replace(old_cal,new_cal)
s=s[:a]+blk+s[b:]

open(p,'w').write(s)
