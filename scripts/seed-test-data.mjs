import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const ALLOWED_TEST_PROJECT_REF = 'exqhvfcgdiboilmnptvc';
const ALLOWED_TEST_PROJECT_URL = 'https://exqhvfcgdiboilmnptvc.supabase.co';
const url = process.env.SMART_SCHOOL_TEST_SUPABASE_URL || '';
const ref = process.env.SMART_SCHOOL_TEST_PROJECT_REF || '';
const key = process.env.SMART_SCHOOL_TEST_SERVICE_ROLE_KEY || '';
const confirmation = process.env.SMART_SCHOOL_TEST_SEED_CONFIRM || '';
const mappingPath = new URL('../config/fingerprint-mappings.json', import.meta.url);
if (!fs.existsSync(mappingPath)) throw new Error('Private local TEST mapping file is required; the fictional example is not used by this script.');
const mappings = JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
if (process.env.SMART_SCHOOL_TEST_MODE !== 'true') throw new Error('SMART_SCHOOL_TEST_MODE must be exactly true.');
if (ref !== ALLOWED_TEST_PROJECT_REF) throw new Error('Project reference is not the single allowed TEST project.');
let parsedUrl;
try { parsedUrl = new URL(url); } catch { throw new Error('TEST Supabase URL is invalid.'); }
if (url !== ALLOWED_TEST_PROJECT_URL || parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== `${ALLOWED_TEST_PROJECT_REF}.supabase.co` || parsedUrl.username || parsedUrl.password || parsedUrl.port || parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) throw new Error('URL does not exactly match the single allowed TEST project.');
if (confirmation !== 'I_UNDERSTAND_TEST_ONLY') throw new Error('Explicit TEST seed confirmation is required.');
if (!key) throw new Error('A private service role key for the allowed TEST project is required.');
const sharedHumanPassword = process.env.SMART_SCHOOL_TEST_SHARED_PASSWORD || '';
const humanPasswords = [sharedHumanPassword, sharedHumanPassword, sharedHumanPassword];
const devicePassword = process.env.SMART_SCHOOL_TEST_DEVICE_PASSWORD || '';
if (humanPasswords.some(password => password.length < 8) || devicePassword.length < 24) throw new Error('Set the shared TEST dashboard password (8+ chars) and a separate device password (24+ chars).');
if (mappings.environment !== 'TEST' || mappings.enrollment_enabled !== false || mappings.device_id !== 'SMART-SCHOOL-TEST-DEVICE-01' || mappings.students?.length !== 2) throw new Error('Private TEST mapping manifest does not match the expected two-student TEST shape.');
const expectedStudents = [
  { student_id:'TEST-STUDENT-MOHAMED-AMINE', display_name:'Mohamed Amin' },
  { student_id:'TEST-STUDENT-YASSER', display_name:'Yasser' },
];
const orderedMappings = expectedStudents.map(expected => mappings.students.find(student => student.student_id === expected.student_id));
const allTemplateIds = orderedMappings.flatMap(student => Array.isArray(student?.template_ids) ? student.template_ids : []);
if (orderedMappings.some(student => !student || !Array.isArray(student.template_ids) || student.template_ids.length !== 5 ||
  student.template_ids.some(id => !Number.isInteger(id) || id < 1 || id > 127)) ||
  allTemplateIds.length !== 10 || new Set(allTemplateIds).size !== 10) {
  throw new Error('Private TEST manifest must map exactly two students to five unique valid sensor slots each.');
}
const studentsForSeed = expectedStudents.map((expected, index) => ({ ...orderedMappings[index], display_name:expected.display_name }));
const studentIds = expectedStudents.map(student => student.student_id);
const db = createClient(ALLOWED_TEST_PROJECT_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
const count = async table => { const { count, error } = await db.from(table).select('*', { count: 'exact', head: true }); if (error) throw new Error(`TEST preflight could not inspect ${table}.`); return count ?? 0; };
for (const table of ['profiles','classes','subjects','students','teachers','parents','teacher_assignments','lessons','lesson_occurrences','attendance','entry_holds','entry_decisions','entry_decision_events','attendance_authorizations','device_scan_events','registered_devices','fingerprint_pilot_students','fingerprint_template_mappings','video_demo_state']) if (await count(table) !== 0) throw new Error(`Refusing non-empty ${table}; use the dedicated empty TEST project.`);

const accounts = [
  { code:'directeur', legacy:'USR-DIRECTEUR', name:'TEST DIRECTOR', role:'DIRECTION', password:humanPasswords[0] },
  { code:'maitre', legacy:'USR-MAITRE', name:'TEST TEACHER', role:'TEACHER', password:humanPasswords[1] },
  { code:'parent', legacy:'USR-PARENT', name:'TEST PARENT', role:'PARENT', password:humanPasswords[2] },
];
const loginEmail = code => `id-${Buffer.from(code).toString('hex')}@login.smart-school-test.invalid`;
const deviceEmail = 'smart-school-test-device@device.smart-school-test.invalid';
const createdAuthIds = [];
const rollbackTasks = [];
const addDelete = (label, run) => rollbackTasks.push({ label, run });
const insert = async (table, rows, rollback) => {
  const { error } = await db.from(table).insert(rows);
  if (error) throw new Error(`TEST seed insert failed for ${table}.`);
  addDelete(table, rollback);
};
const deleteBy = (table, column, value) => async () => {
  const { error } = await db.from(table).delete().eq(column, value);
  if (error) throw error;
};

try {
  for (const account of accounts) {
    const { data, error } = await db.auth.admin.createUser({ email:loginEmail(account.code), password:account.password, email_confirm:true, app_metadata:{ role:account.role, status:'ACTIVE', account_code:account.code } });
    if (error || !data.user) throw new Error('TEST human account creation failed.');
    account.id = data.user.id;
    createdAuthIds.push(data.user.id);
  }
  const { data:deviceData, error:deviceAuthError } = await db.auth.admin.createUser({ email:deviceEmail, password:devicePassword, email_confirm:true, app_metadata:{ purpose:'SMART_SCHOOL_TEST_DEVICE', environment:'TEST' } });
  if (deviceAuthError || !deviceData.user) throw new Error('TEST machine identity creation failed.');
  createdAuthIds.push(deviceData.user.id);

  const students = studentsForSeed.map((student, index) => ({
    student_id:student.student_id, massar_id:`TEST-MASSAR-${index === 0 ? 'A' : 'B'}`,
    first_name:student.display_name, last_name:'TEST', full_name:student.display_name,
    class_id:'TEST-CLASS-01', class_number:index + 1, status:'Actif', provenance:'TEST',
  }));
  await insert('classes',[{class_id:'TEST-CLASS-01',name:'TEST CLASS',level:'TEST',track:'TEST',language:'fr',enrollment:2}],deleteBy('classes','class_id','TEST-CLASS-01'));
  await insert('subjects',[{code:'TEST-SUBJECT',name:'TEST SUBJECT',weekly_hours:1,color:'#4455aa',usual_room:'TEST ROOM'}],deleteBy('subjects','code','TEST-SUBJECT'));
  await insert('teachers',[{teacher_id:'TEST-TEACHER-01',login_id:accounts[1].code,first_name:'TEST',last_name:'TEACHER',full_name:accounts[1].name,subject_code:'TEST-SUBJECT',subject_name:'TEST SUBJECT',shift:'Matin',status:'Actif',max_hours_day:1,max_shift_day:1}],deleteBy('teachers','teacher_id','TEST-TEACHER-01'));
  await insert('students',students,async()=>{const {error}=await db.from('students').delete().in('student_id',studentIds);if(error)throw error;});
  const parentStudent = students.find(student => student.student_id === 'TEST-STUDENT-YASSER');
  await insert('parents',[{parent_id:'TEST-PARENT-01',login_id:accounts[2].code,first_name:'TEST',last_name:'PARENT',full_name:accounts[2].name,student_id:parentStudent.student_id,child_massar_id:parentStudent.massar_id,child_name:parentStudent.full_name,class_id:'TEST-CLASS-01',class_number:parentStudent.class_number,email:loginEmail(accounts[2].code),registration_status:'APPROUVEE',account_status:'ACTIVE'}],deleteBy('parents','parent_id','TEST-PARENT-01'));
  await insert('teacher_assignments',[{teacher_id:'TEST-TEACHER-01',subject_name:'TEST SUBJECT',shift:'Matin',assigned_classes:'TEST-CLASS-01',weekly_hours:1,max_hours_day:1}],deleteBy('teacher_assignments','teacher_id','TEST-TEACHER-01'));
  const lessonRows = [
    {lesson_id:'TEST-LESSON-01',day:'Lundi',day_index:1,shift:'Matin',slot_code:'TEST-01',start_time:'09:00',end_time:'10:00',class_id:'TEST-CLASS-01',subject_code:'TEST-SUBJECT',subject_name:'TEST SUBJECT',teacher_id:'TEST-TEACHER-01',teacher_name:accounts[1].name,room:'TEST ROOM',is_active:true},
    {lesson_id:'TEST-LESSON-VIDEO',day:'Lundi',day_index:1,shift:'Matin',slot_code:'TEST-VIDEO',start_time:'09:00',end_time:'10:00',class_id:'TEST-CLASS-01',subject_code:'TEST-SUBJECT',subject_name:'Démonstration empreinte',teacher_id:'TEST-TEACHER-01',teacher_name:accounts[1].name,room:'TEST ROOM',is_active:false},
  ];
  await insert('lessons',lessonRows,async()=>{const {error}=await db.from('lessons').delete().in('lesson_id',['TEST-LESSON-01','TEST-LESSON-VIDEO']);if(error)throw error;});
  await insert('registered_devices',[{device_id:mappings.device_id,name:'SMART SCHOOL TEST AS608',credential_hash:null,auth_user_id:deviceData.user.id,class_id:'TEST-CLASS-01',active:true}],deleteBy('registered_devices','device_id',mappings.device_id));
  await insert('fingerprint_pilot_students',studentsForSeed.map(student=>({student_id:student.student_id,max_templates:5,enabled:true,note:'TEST-only mappings from private local manifest; enrollment disabled'})),async()=>{const {error}=await db.from('fingerprint_pilot_students').delete().in('student_id',studentIds);if(error)throw error;});
  await insert('fingerprint_template_mappings',studentsForSeed.flatMap(student=>student.template_ids.map(template_id=>({device_id:mappings.device_id,template_id,student_id:student.student_id,active:true}))),deleteBy('fingerprint_template_mappings','device_id',mappings.device_id));
  const { error:parentLinkError } = await db.from('students').update({parent_id:'TEST-PARENT-01',parent_name:accounts[2].name,parent_email:loginEmail(accounts[2].code)}).eq('student_id',parentStudent.student_id);
  if (parentLinkError) throw new Error('TEST parent relationship setup failed.');
  addDelete('parent relationship',async()=>{const {error}=await db.from('students').update({parent_id:null,parent_name:null,parent_phone:null,parent_email:null}).eq('student_id',parentStudent.student_id);if(error)throw error;});
  const profiles = [
    {id:accounts[0].id,account_code:accounts[0].code,legacy_user_id:accounts[0].legacy,full_name:accounts[0].name,role:'DIRECTION',status:'ACTIVE'},
    {id:accounts[1].id,account_code:accounts[1].code,legacy_user_id:accounts[1].legacy,full_name:accounts[1].name,role:'TEACHER',status:'ACTIVE',teacher_id:'TEST-TEACHER-01'},
    {id:accounts[2].id,account_code:accounts[2].code,legacy_user_id:accounts[2].legacy,full_name:accounts[2].name,role:'PARENT',status:'ACTIVE',student_id:parentStudent.student_id},
  ];
  await insert('profiles',profiles,async()=>{const {error}=await db.from('profiles').delete().in('id',accounts.map(account=>account.id));if(error)throw error;});
  const { error:demoResetError } = await db.rpc('service_reset_video_demo',{p_actor_user_id:accounts[0].id,p_confirmed:true});
  if (demoResetError) throw new Error('TEST video attendance fixtures could not be prepared.');
  console.log('TEST seed completed for the exact allowed project. Three human profiles and one machine identity were prepared. Private mapping values are not printed.');
} catch {
  const rollbackFailures = [];
  for (const task of rollbackTasks.reverse()) {
    try { await task.run(); } catch { rollbackFailures.push(task.label); }
  }
  for (const id of createdAuthIds.reverse()) {
    try { const { error } = await db.auth.admin.deleteUser(id); if (error) rollbackFailures.push('Auth identity'); } catch { rollbackFailures.push('Auth identity'); }
  }
  console.error(rollbackFailures.length ? 'TEST seed failed; compensating rollback was incomplete. Inspect only the allowed TEST project before any retry.' : 'TEST seed failed; compensating rollback completed. Inspect the allowed TEST project before retrying.');
  process.exitCode = 1;
}
