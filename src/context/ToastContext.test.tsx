import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './ToastContext';

const Buttons = () => {
    const toast = useToast();
    return (
        <>
            <button onClick={() => toast.success('Saved')}>ok</button>
            <button onClick={() => toast.error('Failed', 'Check your key')}>bad</button>
        </>
    );
};

describe('toasts', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        render(<ToastProvider><Buttons /></ToastProvider>);
    });
    afterEach(() => vi.useRealTimers());

    it('clears a success message by itself', () => {
        fireEvent.click(screen.getByText('ok'));
        expect(screen.getByRole('status')).toHaveTextContent('Saved');
        act(() => vi.advanceTimersByTime(5000));
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('holds a message while it is hovered', () => {
        fireEvent.click(screen.getByText('ok'));
        fireEvent.mouseEnter(screen.getByRole('status'));
        act(() => vi.advanceTimersByTime(60000));
        expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('keeps an error until it is dismissed', () => {
        fireEvent.click(screen.getByText('bad'));
        act(() => vi.advanceTimersByTime(60000));
        expect(screen.getByRole('alert')).toHaveTextContent('Check your key');
        fireEvent.click(screen.getByLabelText('Dismiss'));
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('replaces a repeated message instead of stacking it', () => {
        fireEvent.click(screen.getByText('bad'));
        fireEvent.click(screen.getByText('bad'));
        expect(screen.getAllByRole('alert')).toHaveLength(1);
    });
});
