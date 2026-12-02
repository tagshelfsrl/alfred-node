/**
 * A text value from a list that Alfred can add to, such as a job's stage or
 * a file's status. Editors suggest the values known today, and any other
 * text is accepted too, so code written against this version keeps compiling
 * and running when Alfred introduces a new value. Always handle the value
 * you do not recognise, for example with a `default` branch.
 */
export type Extensible<T extends string> = T | (string & {});

/**
 * A value the caller sends from a fixed list: the enum member, or the same
 * value as plain text. `Choice<JobView>` accepts `JobView.Full` and `"full"`,
 * and refuses anything that is not in the list.
 */
export type Choice<E extends string> = E | `${E}`;
