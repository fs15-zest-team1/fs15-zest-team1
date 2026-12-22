'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  AlertDialog,
  AlertDialogAction,
} from '@/components/ui/dialog';
import { Drawer, DrawerClose } from '@/components/ui/drawer';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const options = [
  { value: 'document', label: '서류 전형' },
  { value: 'interview', label: '직무 면접' },
  { value: 'final', label: '최종 면접' },
  { value: 'closed', label: '종료된 전형', disabled: true },
];

const longJobName = '글로벌서비스플랫폼프론트엔드개발자채용공고'.repeat(2);
const longJobUrl = `https://example.com/jobs/${'x'.repeat(160)}`;
const longModalText = `${longJobName} ${longJobUrl}`;
const longModalBody = (
  <>
    <p>{longJobName}</p>
    <p>{longJobUrl}</p>
  </>
);

export function ComplexExamples() {
  const [selected, setSelected] = useState('interview');
  const [submission, setSubmission] = useState('제출 전');
  const [confirmed, setConfirmed] = useState(0);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSubmission(
      `선택 결과: ${formData.get('stage')} / ${formData.get('controlled')}`,
    );
  }

  return (
    <>
      <section className="space-y-4 rounded-card border border-line bg-surface-default p-6">
        <h2 className="text-heading-2">Select</h2>
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={handleSubmit}
          onReset={() => setSubmission('제출 전')}
        >
          <FormField label="일정 유형" description="단일 선택" required>
            <Select
              name="stage"
              options={options}
              placeholder="일정 유형 선택"
            />
          </FormField>
          <FormField label="제어형 일정 유형" required>
            <Select
              name="controlled"
              options={options}
              value={selected}
              onValueChange={setSelected}
            />
          </FormField>
          <FormField label="필수 전형" error="전형을 선택하세요.">
            <Select options={options} />
          </FormField>
          <FormField label="선택 불가" disabled>
            <Select options={options} defaultValue="interview" />
          </FormField>
          <Button type="submit" className="w-fit">
            선택 제출
          </Button>
          <Button type="reset" variant="secondary" className="w-fit">
            선택 초기화
          </Button>
          <output className="self-center text-body-small" aria-live="polite">
            {submission}
          </output>
        </form>
      </section>
      <section className="space-y-4 rounded-card border border-line bg-surface-default p-6">
        <h2 className="text-heading-2">Dialog · AlertDialog · Drawer</h2>
        <div className="flex flex-wrap gap-2">
          <Dialog
            trigger={<Button variant="secondary">일정 편집 열기</Button>}
            title="전형 일정 편집"
            description="일정 정보를 확인하세요."
            size="wide"
            actions={
              <DialogClose asChild>
                <Button>저장 및 닫기</Button>
              </DialogClose>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="일정 이름">
                <Input defaultValue="1차 직무 면접" />
              </FormField>
              <FormField label="모달 일정 유형">
                <Select options={options} defaultValue="interview" />
              </FormField>
            </div>
          </Dialog>
          <AlertDialog
            trigger={<Button variant="secondary">재생성 확인 열기</Button>}
            title="AI 초안을 다시 만들까요?"
            description="작성 중인 본문과 선택한 경험은 유지돼요."
            cancelLabel="계속 편집"
            actions={
              <AlertDialogAction asChild>
                <Button onClick={() => setConfirmed((count) => count + 1)}>
                  새 초안 생성
                </Button>
              </AlertDialogAction>
            }
          />
          <Drawer
            trigger={<Button variant="secondary">내 계정 Drawer 열기</Button>}
            title="내 계정"
            description="프로필 정보를 확인하세요."
            actions={
              <DrawerClose asChild>
                <Button>변경 저장</Button>
              </DrawerClose>
            }
          >
            <FormField label="GitHub 사용자 ID">
              <Input defaultValue="zest-demo" />
            </FormField>
          </Drawer>
          <Drawer
            size="wide"
            trigger={<Button variant="secondary">경험 선택 Drawer 열기</Button>}
            title="활용할 경험 선택"
            description="문항에 활용할 경험을 선택하세요."
            actions={
              <DrawerClose asChild>
                <Button>선택 적용</Button>
              </DrawerClose>
            }
          >
            <div className="space-y-3">
              {Array.from({ length: 18 }, (_, index) => (
                <div
                  key={index}
                  className="rounded-control border border-line p-4"
                >
                  <Checkbox
                    label={`경험 ${index + 1}`}
                    defaultChecked={index === 0}
                  />
                  <p className="mt-2 text-body-small text-content-secondary">
                    경험 선택 검증 표본
                  </p>
                </div>
              ))}
            </div>
          </Drawer>
          <Dialog
            trigger={<Button variant="secondary">긴 텍스트 Dialog</Button>}
            title={longModalText}
            description={longModalText}
            actions={
              <DialogClose asChild>
                <Button>확인</Button>
              </DialogClose>
            }
          >
            {longModalBody}
          </Dialog>
          <AlertDialog
            trigger={<Button variant="secondary">긴 텍스트 AlertDialog</Button>}
            title={longModalText}
            description={longModalText}
            actions={
              <AlertDialogAction asChild>
                <Button>확인</Button>
              </AlertDialogAction>
            }
          >
            {longModalBody}
          </AlertDialog>
          <Drawer
            trigger={<Button variant="secondary">긴 텍스트 Drawer</Button>}
            title={longModalText}
            description={longModalText}
            actions={
              <DrawerClose asChild>
                <Button>확인</Button>
              </DrawerClose>
            }
          >
            {longModalBody}
          </Drawer>
        </div>
        <output
          aria-live="polite"
          className="text-body-small text-content-secondary"
        >
          확인 {confirmed}회
        </output>
      </section>
    </>
  );
}
