import { describe,it,expect } from 'vitest';
import { safePageUrl,validatePageEdits } from './page-content';
describe('Public page edits',()=>{
 it('rejects executable links',()=>{expect(safePageUrl('javascript:alert(1)')).toBe(false);expect(safePageUrl('//evil.example')).toBe(false);expect(safePageUrl('/uploads/photo.jpg',true)).toBe(true);});
 it('rejects oversized public text',()=>{expect(()=>validatePageEdits({values:{f1:'x'.repeat(20001)},sections:[]})).toThrow();});
});
