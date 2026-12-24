from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from pathlib import Path
# The empty sheet HSGA fills in; the portal offers it and reads it back
# (apps/web/src/lib/schoolSheet.ts checks these headings). Needs openpyxl.
OUT=Path(__file__).resolve().parents[2]/'apps/web/public/HSGA-schools-and-leaders.xlsx'
DISTRICTS="""Adilabad|Bhadradri Kothagudem|Hanumakonda|Hyderabad|Jagtial|Jangaon|Jayashankar Bhupalpally|Jogulamba Gadwal|Kamareddy|Karimnagar|Khammam|Kumuram Bheem Asifabad|Mahabubabad|Mahabubnagar|Mancherial|Medak|Medchal–Malkajgiri|Mulugu|Nagarkurnool|Nalgonda|Narayanpet|Nirmal|Nizamabad|Peddapalli|Rajanna Sircilla|Ranga Reddy|Sangareddy|Siddipet|Suryapet|Vikarabad|Wanaparthy|Warangal|Yadadri Bhuvanagiri""".split('|')
assert len(DISTRICTS)==33
ROLES=['State Official','District Official','Secretary','Treasurer']
NAVY,GREEN='0F2537','1E5A38'
f=lambda **k: Font(name='Arial',size=k.pop('size',11),**k)
fill=lambda c: PatternFill('solid',start_color=c,end_color=c)
thin=Side(style='thin',color='CBD5E1'); box=Border(left=thin,right=thin,top=thin,bottom=thin)
LAST=303
wb=Workbook()

# --- Read first ------------------------------------------------------------------
ws=wb.active; ws.title='Read first'; ws.sheet_view.showGridLines=False
ws.column_dimensions['A'].width=30; ws.column_dimensions['B'].width=92
rows=[('t','HSGA Telangana: schools and leaders'),
('p','Please fill in the two sheets, "Schools" and "Officials", and send this file back. We will add everything to the HSGA system.'),
('h','How to fill it in'),
('r','Yellow boxes','Type here. Row 3 is only an example; we skip it.'),
('r','Headings with *','Must be filled in. A box turns red if it is still missing.'),
('r','One row for each school','The Scout Master and the Guide Captain go in the same row. If a school has a second Scout or Guide unit, add one more row with the same district and school name, and fill in only the new unit.'),
('r','No unit yet','If a school has only Scouts, leave the Guide boxes empty, and the other way round.'),
('r','Emails','Each person needs their own email. It is how they sign in. If one person does two jobs, write the same name and email in both places.'),
('r','Not sure','Leave the box empty and tell us. Please do not guess.'),
('h','How to find the latitude and longitude'),
('r','1. Open Google Maps','Do this on a phone and search for the school.'),
('r','2. Press and hold','Hold your finger on the school building until a red pin appears.'),
('r','3. Copy the two numbers','For example 17.385000, 78.486700. The first number is the latitude, the second is the longitude.'),
('r','Why we need them','A leader checks in at the school with the phone, and the system compares the phone with this location. Without it, check-ins at that school cannot count.'),
('h','Who is who'),
('r','School Coordinator','Looks after the school in the system: students, camps, uniform requests and fees.'),
('r','Scout Master, Guide Captain','Leads the unit, checks in at the school and records training.'),
('r','State Official','Sees the whole state.'),
('r','District Official','Sees the schools of one district. Write the district next to the name.'),
('r','Secretary','Sets the fees, approves uniform requests, and confirms payments.'),
('r','Treasurer','Confirms payments and enters expenses.'),
('h','Please do not write in this file'),
('r','Private details','No student names, passwords, Aadhaar numbers or bank details.')]
n=1
for row in rows:
    k=row[0]
    if k in 'tp' or k=='h':
        if k=='h': n+=1
        ws.merge_cells(start_row=n,start_column=1,end_row=n,end_column=2); c=ws.cell(n,1,row[1])
        c.font=f(size=18,bold=True,color=NAVY) if k=='t' else f(size=13,bold=True,color=GREEN) if k=='h' else f()
        c.alignment=Alignment(wrap_text=True,vertical='center'); ws.row_dimensions[n].height={'t':30,'h':24,'p':34}[k]
    else:
        a,b=ws.cell(n,1,row[1]),ws.cell(n,2,row[2]); a.font=f(bold=True); b.font=f()
        for c in (a,b): c.alignment=Alignment(wrap_text=True,vertical='top')
        ws.row_dimensions[n].height=17*(1+len(row[2])//88)+3
        if row[1]=='Yellow boxes': a.fill=fill('FFF9DB'); a.border=box
    n+=1

# --- Lists (hidden) --------------------------------------------------------------
ls=wb.create_sheet('Lists')
for i,d in enumerate(DISTRICTS,1): ls.cell(i,1,d)
for i,d in enumerate(ROLES,1): ls.cell(i,2,d)
ls.sheet_state='hidden'

def table(title,groups,example,index):
    s=wb.create_sheet(title,index); col=1; cols=[]
    for g,color,heads in groups:
        a=s.cell(1,col,g); a.font=f(size=12,bold=True,color='FFFFFF')
        for i,(h,w,note) in enumerate(heads):
            s.cell(1,col+i).fill=fill(color)
            c=s.cell(2,col+i,h); c.font=f(bold=True,color=NAVY); c.fill=fill('E6EEF5'); c.border=box
            c.alignment=Alignment(wrap_text=True,vertical='center',horizontal='center'); s.column_dimensions[L(col+i)].width=w
            cols.append((h,note))
        if len(heads)>1: s.merge_cells(start_row=1,start_column=col,end_row=1,end_column=col+len(heads)-1)
        a.alignment=Alignment(horizontal='left',vertical='center',indent=1); col+=len(heads)
    s.row_dimensions[1].height=22; s.row_dimensions[2].height=48
    for i,v in enumerate(example,1):
        c=s.cell(3,i,v); c.font=f(size=10,italic=True,color='64748B'); c.fill=fill('F1F5F9'); c.border=box; c.alignment=Alignment(vertical='center')
    for r in range(4,LAST+1):
        for i in range(1,len(cols)+1):
            c=s.cell(r,i); c.fill=fill('FFF9DB'); c.border=box; c.font=f(); c.alignment=Alignment(vertical='center')
    s.sheet_view.zoomScale=100; s.page_setup.orientation='landscape'; s.page_setup.paperSize=9; s.page_setup.fitToWidth=1; s.page_setup.fitToHeight=0; s.sheet_properties.pageSetUpPr.fitToPage=True
    s.print_title_rows='1:2'
    return s,cols

def rule(s,col,kind,title,msg,style='stop',**k):
    d=DataValidation(type=kind,allow_blank=True,showErrorMessage=True,showInputMessage=True,errorStyle=style,errorTitle=title,error=msg,promptTitle=title,prompt=k.pop('prompt',msg),**k)
    s.add_data_validation(d); d.add(f'{col}4:{col}{LAST}')
def email(s,col,who):
    rule(s,col,'custom','Email',f'Please type a full email address, such as name@gmail.com, without spaces.',formula1=f'=AND(ISNUMBER(FIND("@",{col}4)),ISNUMBER(FIND(".",{col}4)),ISERROR(FIND(" ",{col}4)))',prompt=f'{who} signs in with this email. Each person needs their own.')
RED=fill('FECACA')
def missing(s,cols,when):
    for c in cols: s.conditional_formatting.add(f'{c}4:{c}{LAST}',FormulaRule(formula=[f'AND({when},TRIM({c}4)="")'],fill=RED))

s,_=table('Schools',[
 ('The school',NAVY,[('District *',22,''),('School name *',34,''),('School code',13,''),('UDISE code',15,''),('Address',36,''),('PIN code',11,''),('Latitude *',13,''),('Longitude *',13,'')]),
 ('School Coordinator','17364F',[('Name *',24,''),('Email *',30,'')]),
 ('Scouts',GREEN,[('Scout unit name',20,''),('Scout Master name',24,''),('Scout Master email',30,'')]),
 ('Guides','7A3E00',[('Guide unit name',20,''),('Guide Captain name',24,''),('Guide Captain email',30,'')])],
 ['Hyderabad','EXAMPLE: ZP High School, Amberpet','HYD-001','36000000001','Main Road, Amberpet, Hyderabad','500013',17.385,78.4867,'Anita Rao','anita@example.com','Scout Troop 1','Ravi Kumar','ravi@example.com','Guide Company 1','Lakshmi Devi','lakshmi@example.com'],1)
s.freeze_panes='C4'
for r in range(3,LAST+1):
    for c in 'CDF': s[f'{c}{r}'].number_format='@'
    for c in 'GH': s[f'{c}{r}'].number_format='0.000000'
rule(s,'A','list','District','This district is not in the list. Choose one from the list, or keep it if HSGA uses this name.',style='warning',formula1='=Lists!$A$1:$A$33',prompt='Choose the district from the list.')
rule(s,'C','textLength','School code','The code can have up to 20 letters and numbers.',operator='between',formula1='1',formula2='20',prompt='A short code if HSGA has one. If not, leave it empty and we will make one.')
rule(s,'D','textLength','UDISE code','The UDISE code has exactly 11 digits.',operator='equal',formula1='11',prompt='The 11-digit government school code. You can leave it empty.')
rule(s,'F','textLength','PIN code','The PIN code has 6 digits.',operator='equal',formula1='6')
rule(s,'G','decimal','Latitude','In Telangana the latitude is between 15 and 20. Did you swap the two numbers?',operator='between',formula1='15',formula2='20.5',prompt='The first number from Google Maps, about 15 to 20.')
rule(s,'H','decimal','Longitude','In Telangana the longitude is between 76 and 82. Did you swap the two numbers?',operator='between',formula1='76',formula2='82',prompt='The second number from Google Maps, about 77 to 81.')
email(s,'J','The School Coordinator'); email(s,'M','The Scout Master'); email(s,'P','The Guide Captain')
# A second unit of a school already listed above needs only the unit's own boxes.
first='AND(TRIM($B4)<>"",COUNTIFS($A$3:$A3,$A4,$B$3:$B3,$B4)=0)'
missing(s,'A','TRIM($B4)<>""'); missing(s,'GHIJ',first)
missing(s,'B','COUNTA($A4,$C4:$P4)>0')
for a,b,c in (('K','L','M'),('N','O','P')): missing(s,(a,b,c),f'COUNTA(${a}4:${c}4)>0')

o,_=table('Officials',[('HSGA officials',NAVY,[('Role *',22,''),('Name *',28,''),('Email *',34,''),('District (only for a District Official)',30,'')])],
 ['District Official','EXAMPLE: Suresh Reddy','suresh@example.com','Warangal'],2)
o.freeze_panes='A4'
rule(o,'A','list','Role','Choose a role from the list.',formula1='=Lists!$B$1:$B$4')
email(o,'C','This person')
rule(o,'D','list','District','This district is not in the list. Choose one from the list, or keep it if HSGA uses this name.',style='warning',formula1='=Lists!$A$1:$A$33',prompt='Only for a District Official.')
missing(o,'ABC','COUNTA($A4:$D4)>0'); missing(o,'D','$A4="District Official"')
wb.properties.title='HSGA Telangana: schools and leaders'; wb.properties.creator='HSGA Telangana'
wb.active=0; wb.save(OUT); print(wb.sheetnames)
