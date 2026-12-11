import { Component, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  heroChevronDoubleLeft,
  heroChevronDoubleRight,
  heroChevronLeft,
  heroChevronRight,
} from '@ng-icons/heroicons/outline';
import {
  NgpPagination,
  NgpPaginationButton,
  NgpPaginationFirst,
  NgpPaginationLast,
  NgpPaginationNext,
  NgpPaginationPrevious,
} from 'ng-primitives/pagination';

@Component({
  selector: 'app-pagination',
  imports: [
    NgIcon,
    NgpPagination,
    NgpPaginationButton,
    NgpPaginationFirst,
    NgpPaginationNext,
    NgpPaginationPrevious,
    NgpPaginationLast,
  ],
  providers: [
    provideIcons({
      heroChevronDoubleLeft,
      heroChevronDoubleRight,
      heroChevronLeft,
      heroChevronRight,
    }),
  ],
  template: `
    <nav
      [(ngpPaginationPage)]="page"
      ngpPagination
      ngpPaginationPageCount="5"
      aria-label="Pagination Navigation"
    >
      <ul class="flex items-center gap-2">
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-100 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-300 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationFirst
            aria-label="First Page"
          >
            <ng-icon name="heroChevronDoubleLeft" />
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-100 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-300 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationPrevious
            aria-label="Previous Page"
          >
            <ng-icon name="heroChevronLeft" />
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-200 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-700 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationButton
            ngpPaginationButtonPage="1"
            aria-label="Page 1"
          >
            1
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-200 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-700 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationButton
            ngpPaginationButtonPage="2"
            aria-label="Page 2"
          >
            2
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-200 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-700 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationButton
            ngpPaginationButtonPage="3"
            aria-label="Page 3"
          >
            3
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-200 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-700 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationButton
            ngpPaginationButtonPage="4"
            aria-label="Page 4"
          >
            4
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-200 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-700 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationButton
            ngpPaginationButtonPage="5"
            aria-label="Page 5"
          >
            5
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-100 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-300 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationNext
            aria-label="Next Page"
          >
            <ng-icon name="heroChevronRight" />
          </button>
        </li>
        <li>
          <button
            class="flex h-8 w-8 items-center justify-center rounded-lg border-none bg-white text-[14px] font-medium text-gray-900 shadow-sm outline-hidden transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-gray-100 data-disabled:cursor-not-allowed data-disabled:bg-gray-100 data-disabled:text-gray-300 data-disabled:shadow-none data-selected:bg-[#f01e2b] data-selected:text-white dark:border dark:border-zinc-800 dark:bg-zinc-950 dark:text-gray-100 dark:shadow-sm dark:ring-1 dark:ring-white/10 dark:hover:bg-gray-900 dark:focus-visible:outline-blue-400 dark:active:bg-gray-800 dark:data-disabled:border-none dark:data-disabled:bg-zinc-900 dark:data-disabled:text-gray-300 dark:data-selected:border-none dark:data-selected:bg-[#ff4651] dark:data-selected:text-white"
            ngpPaginationLast
            aria-label="Last Page"
          >
            <ng-icon name="heroChevronDoubleRight" />
          </button>
        </li>
      </ul>
    </nav>
  `,
  styles: ``,
})
export default class PaginationExample {
  /**
   * The currently selected page.
   */
  readonly page = signal<number>(1);
}
