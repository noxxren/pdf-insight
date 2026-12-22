import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast, type Notice } from './Toast';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const label = 'Powiadomienie o błędzie';
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('Toast', () => {
  it('nic nie pokazuje bez powiadomienia', () => {
    render(<Toast notice={null} />);

    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('pokazuje komunikat i znika po 5 sekundach, nie wcześniej', () => {
    render(<Toast notice={{ message: 'Coś poszło nie tak' }} />);

    expect(screen.getByText('Coś poszło nie tak')).toBeTruthy();
    wait(4999);
    expect(screen.queryByLabelText(label)).not.toBeNull();
    wait(1);
    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('da się je zamknąć przyciskiem', () => {
    render(<Toast notice={{ message: 'Błąd' }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Zamknij powiadomienie' }));

    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('nie ma roli alertu, bo ten sam błąd ogłasza komunikat w wyniku', () => {
    render(<Toast notice={{ message: 'Błąd' }} />);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('nie znika, gdy wskaźnik jest nad nim, a po zjechaniu odlicza 5 sekund od nowa', () => {
    render(<Toast notice={{ message: 'Błąd' }} />);
    const toast = screen.getByLabelText(label);

    fireEvent.mouseEnter(toast);
    wait(60_000);
    expect(screen.queryByLabelText(label)).not.toBeNull();

    fireEvent.mouseLeave(toast);
    wait(4999);
    expect(screen.queryByLabelText(label)).not.toBeNull();
    wait(1);
    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('nie znika, gdy fokus jest w środku', () => {
    render(<Toast notice={{ message: 'Błąd' }} />);

    fireEvent.focus(screen.getByRole('button', { name: 'Zamknij powiadomienie' }));
    wait(60_000);

    expect(screen.queryByLabelText(label)).not.toBeNull();
  });

  it('pokazuje się znowu dla nowego zdarzenia z tym samym komunikatem', () => {
    const { rerender } = render(<Toast notice={{ message: 'Ten sam błąd' }} />);
    wait(5000);
    expect(screen.queryByLabelText(label)).toBeNull();

    rerender(<Toast notice={{ message: 'Ten sam błąd' }} />);

    expect(screen.queryByLabelText(label)).not.toBeNull();
  });

  it('nie pokazuje zamkniętego powiadomienia po ponownym renderze', () => {
    const notice: Notice = { message: 'Błąd' };
    const { rerender } = render(<Toast notice={notice} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij powiadomienie' }));

    rerender(<Toast notice={notice} />);

    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('po zamknięciu spod wskaźnika następne powiadomienie też znika samo', () => {
    const { rerender } = render(<Toast notice={{ message: 'Pierwszy' }} />);
    const toast = screen.getByLabelText(label);
    fireEvent.mouseEnter(toast);
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij powiadomienie' }));

    rerender(<Toast notice={{ message: 'Drugi' }} />);
    wait(5000);

    expect(screen.queryByLabelText(label)).toBeNull();
  });
});
